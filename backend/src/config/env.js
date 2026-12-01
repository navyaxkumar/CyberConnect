import "dotenv/config";

const isPositiveInteger = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1;
};

export const validateEnvironment = () => {
  const missing = [];
  if (!process.env.MONGO_URI && !process.env.MONGODB_URI) {
    missing.push("MONGO_URI or MONGODB_URI must be set");
  }
  if (!process.env.JWT_SECRET) missing.push("JWT_SECRET must be set");
  if (!process.env.CLIENT_URL) missing.push("CLIENT_URL must be set");

  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    missing.push("JWT_SECRET must be set and at least 32 characters long");
  }

  if (missing.length > 0) {
    throw new Error(`Invalid environment configuration: ${missing.join("; ")}`);
  }

  const configuredOrigins = process.env.CLIENT_URL.split(",").map((origin) => origin.trim()).filter(Boolean);
  if (!configuredOrigins.length || configuredOrigins.some((origin) => {
    try {
      const url = new URL(origin);
      return url.protocol !== "http:" && url.protocol !== "https:";
    } catch {
      return true;
    }
  })) {
    throw new Error("CLIENT_URL must contain valid HTTP(S) origins");
  }

  const nodeEnv = process.env.NODE_ENV || "development";
  if (!["development", "test", "production"].includes(nodeEnv)) {
    throw new Error("NODE_ENV must be development, test, or production");
  }

  if (process.env.JWT_EXPIRES_DAYS) {
    if (!isPositiveInteger(process.env.JWT_EXPIRES_DAYS)) {
      throw new Error("JWT_EXPIRES_DAYS must be a positive integer");
    }

    if (process.env.PORT && (!isPositiveInteger(process.env.PORT) || Number(process.env.PORT) > 65535)) {
      throw new Error("PORT must be an integer from 1 to 65535");
    }
  }

  if (process.env.COOKIE_SAME_SITE) {
    if (!["lax", "strict", "none"].includes(process.env.COOKIE_SAME_SITE.toLowerCase())) {
      throw new Error("COOKIE_SAME_SITE must be lax, strict, or none");
    }
  }

  if (process.env.COOKIE_SAME_SITE?.toLowerCase() === "none" && nodeEnv !== "production") {
    // Cookie generation makes SameSite=None cookies secure in every environment.
    // Production deployments should still terminate HTTPS in front of the API.
  }
};

