import config from "./src/configs/config.js";
import connectDB from "./src/configs/db.js";
import app from "./src/app.js";

const PORT = config.port || 3003;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();