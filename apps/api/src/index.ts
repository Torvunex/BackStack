import { app } from "./app";
import { env } from "./config/env";
import { checkDbHealth } from "./db";

async function bootstrap() {
    try {
        const dbTime = await checkDbHealth();
        console.log(`PostgreSQL connected (server time: ${dbTime})`);

        app.listen(env.PORT, () => {
            console.log(`BackStack API running at http://localhost:${env.PORT}`);
        });
    } catch (error) {
        console.error("Failed to start BackStack API:", error);
        process.exit(1);
    }
}

bootstrap();