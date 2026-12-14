/**
 * One-off helper: generate a bcryptjs hash for ADMIN_PASSWORD_HASH.
 * Usage: npm run hash-password --workspace server -- "your-password-here"
 */
import bcrypt from "bcryptjs";

const password = process.argv[2];

if (!password) {
  console.error('Usage: npm run hash-password --workspace server -- "your-password"');
  process.exit(1);
}

const hash = bcrypt.hashSync(password, 10);
console.log(hash);
