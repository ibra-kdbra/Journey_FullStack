import sequelize from "./helpers/db";
import app from "./app";

(async () => {
    try {
        // The schema comes from the sequelize-cli migrations (npm run migrate:up);
        // sync() would create tables from the models and drift from them.
        await sequelize.authenticate()
        console.log('Connection has been established successfully.');

        app.listen(3000, () => {
            console.log("Server started on port 3000");
        });
    } catch (error) {
        console.error(error);
    }
})()
