import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Creates the admin account from env vars the first time. Run it with
// `npm run db:seed`; every production build runs it too, and missing or
// placeholder ADMIN_* vars just skip it with a warning.
//
// An account that already exists keeps its password, name, and username.
// Overwriting them here meant each deploy undid whatever was changed on
// /profile/edit and let the old password back in. If the password is lost, set
// ADMIN_RESET=true and a new ADMIN_PASSWORD for one run, then unset it.
//
// An ordinary account that already has ADMIN_EMAIL is left ordinary: signup
// doesn't verify addresses, so it could be anyone's. ADMIN_RESET takes it over,
// password and all, which also signs out whoever was using it.
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? "Admin";
  const username = (process.env.ADMIN_USERNAME ?? "admin").toLowerCase();

  if (!email || !password || password === "change-me-before-seeding") {
    console.warn(
      "Seed skipped: set ADMIN_EMAIL and a real ADMIN_PASSWORD (not the placeholder) " +
        "in the environment to create/update the admin account.",
    );
    return;
  }

  const passwordHash = await bcrypt.hash(password.trim(), 12);
  const reset = process.env.ADMIN_RESET === "true";

  const existing = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  if (existing && existing.role !== "ADMIN" && !reset) {
    console.warn(
      "Seed skipped: ADMIN_EMAIL belongs to an ordinary account. If it's yours, set " +
        "ADMIN_RESET=true for one run to make it the admin with ADMIN_PASSWORD.",
    );
    return;
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN", ...(reset ? { passwordHash } : {}) },
    create: { email, username, name, passwordHash, role: "ADMIN" },
  });

  console.log(`Admin account ready: @${user.username}${reset ? " (password reset from ADMIN_PASSWORD)" : ""}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
