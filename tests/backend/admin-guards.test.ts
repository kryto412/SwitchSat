import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => null),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        email: "admin@satprep.com",
        role: "ADMIN",
        isBanned: false,
      })),
    },
  },
}));

import { updateAdminUser } from "../../src/lib/services/admin-users.service";
import { isLocalDeviceRequest } from "../../src/lib/device-guard";

describe("Device-Only Admin Guard", () => {
  it("allows direct localhost/loopback requests", () => {
    expect(
      isLocalDeviceRequest(new Headers({ host: "localhost:3000" }))
    ).toBe(true);
    expect(
      isLocalDeviceRequest(new Headers({ host: "127.0.0.1:3000" }))
    ).toBe(true);
  });

  it("blocks tunnel, proxy, and remote host requests", () => {
    expect(
      isLocalDeviceRequest(
        new Headers({
          host: "demo.trycloudflare.com",
          "x-forwarded-for": "203.0.113.5",
        })
      )
    ).toBe(false);
    expect(
      isLocalDeviceRequest(
        new Headers({
          host: "localhost:3000",
          "cf-connecting-ip": "198.51.100.1",
        })
      )
    ).toBe(false);
    expect(
      isLocalDeviceRequest(new Headers({ host: "192.168.1.50:3000" }))
    ).toBe(false);
  });
});

describe("Admin Self-Protection Guards", () => {
  it("prevents an admin from banning themselves", async () => {
    await expect(
      updateAdminUser({
        adminId: "admin-1",
        targetUserId: "admin-1",
        input: { action: "BAN" },
      })
    ).rejects.toMatchObject({
      code: "CANNOT_SELF_BAN",
      status: 400,
    });
  });

  it("prevents an admin from demoting themselves", async () => {
    await expect(
      updateAdminUser({
        adminId: "admin-1",
        targetUserId: "admin-1",
        input: { action: "SET_ROLE", role: "STUDENT" },
      })
    ).rejects.toMatchObject({
      code: "CANNOT_SELF_DEMOTE",
      status: 400,
    });
  });
});
