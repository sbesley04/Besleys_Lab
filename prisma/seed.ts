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
