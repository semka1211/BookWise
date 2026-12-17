import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_LIFETIME_SECONDS = 5 * 60;

interface ConfirmationPayload {
  bookId: number;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.BOOKWISE_CONFIRMATION_SECRET;

  if (!secret || secret.length < 40) {
    throw new Error(
      "BOOKWISE_CONFIRMATION_SECRET is missing or invalid."
    );
  }

  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
}

export function createDeleteConfirmationToken(
  bookId: number
): string {
  if (!Number.isSafeInteger(bookId) || bookId <= 0) {
    throw new Error("Invalid book ID.");
  }

  const payload: ConfirmationPayload = {
    bookId,
    exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
  };

  const encodedPayload = Buffer
    .from(JSON.stringify(payload))
    .toString("base64url");

  const signature = sign(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

export function verifyDeleteConfirmationToken(
  token: string,
  expectedBookId: number
): boolean {
  try {
    if (
      typeof token !== "string" ||
      token.length > 2048 ||
      !Number.isSafeInteger(expectedBookId) ||
      expectedBookId <= 0
    ) {
      return false;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
      return false;
    }

    const [encodedPayload, receivedSignature] = parts;

    if (!encodedPayload || !receivedSignature) {
      return false;
    }

    const expectedSignature = sign(encodedPayload);

    const receivedBuffer = Buffer.from(receivedSignature, "base64url");
    const expectedBuffer = Buffer.from(expectedSignature, "base64url");

    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
      return false;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as ConfirmationPayload;

    if (
      !Number.isSafeInteger(payload.bookId) ||
      !Number.isSafeInteger(payload.exp) ||
      payload.bookId !== expectedBookId ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}
