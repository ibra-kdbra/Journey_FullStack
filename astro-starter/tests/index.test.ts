import { experimental_AstroContainer as AstroContainer } from "astro/container";
import reactRenderer from "@astrojs/react/server.js";
import { expect, test } from "vitest";
import Index from "../src/pages/index.astro";
import NotFound from "../src/pages/404.astro";

async function createContainer() {
    const container = await AstroContainer.create();
    container.addServerRenderer({ name: "@astrojs/react", renderer: reactRenderer });
    container.addClientRenderer({
        name: "@astrojs/react",
        entrypoint: "@astrojs/react/client.js",
    });
    return container;
}

test("index page renders its title, description and main sections", async () => {
    const container = await createContainer();
    const html = await container.renderToString(Index);

    expect(html).toContain("<title>Astro Starter Template</title>");
    expect(html).toContain("A modern, performance-focused starter template");
    expect(html).toContain("<main");
});

test("404 page renders", async () => {
    const container = await createContainer();
    const html = await container.renderToString(NotFound);

    expect(html).toContain("<html");
});
