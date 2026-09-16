import dotenv from "dotenv";
dotenv.config();

if (!process.env.PORT) {
  throw new Error("PORT is not defined in the environment variables");
}

if (!process.env.MONGO_URI) {
  throw new Error("MONGO_URI is not defined in the environment variables");
}

if (!process.env.COORDINATES_API) {
  throw new Error(
    "COORDINATES_API is not defined in the environment variables",
  );
}

if (!process.env.AUTOCOMPLETE_API) {
  throw new Error(
    "AUTOCOMPLETE_API is not defined in the environment variables",
  );
}

if (!process.env.DISTANCE_API) {
  throw new Error("DISTANCE_API is not defined in the environment variables");
}

const config = {
  port: process.env.PORT,
  MONGO_URI: process.env.MONGO_URI,
  COORDINATES_API: process.env.COORDINATES_API,
  AUTOCOMPLETE_API: process.env.AUTOCOMPLETE_API,
  DISTANCE_API: process.env.DISTANCE_API,
};

export default config;
