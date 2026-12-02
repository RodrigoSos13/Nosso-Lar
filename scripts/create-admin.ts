import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

class PasswordInputError extends Error {}

async function main() {
  const email = z.email().max(254).parse(process.argv[2]?.trim().toLowerCase());
  const name = z
    .string()
    .trim()
    .min(2)
    .max(100)
    .parse(process.argv[3] ?? "Administrador");
  let input = "";
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 512) throw new PasswordInputError("Use uma senha de 12 a 128 caracteres.");
  }
  const password = input.replace(/\r?\n$/, "");
  if (password.length < 12 || password.length > 128)
    throw new PasswordInputError("Use uma senha de 12 a 128 caracteres.");
  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      email,
      name,
      role: "admin",
      emailVerified: true,
      accounts: {
        create: {
          id: randomUUID(),
          providerId: "credential",
          accountId: id,
          password: await hashPassword(password),
        },
      },
    },
  });
  console.log("Administrador criado.");
}
try {
  await main();
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error("Informe um e-mail e nome válidos.");
  } else if (error instanceof PasswordInputError) {
    console.error(error.message);
  } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    console.error("Já existe uma conta com esse e-mail.");
  } else {
    console.error(
      "Não foi possível salvar o administrador. Confira a conexão e as migrations do banco.",
    );
  }
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
