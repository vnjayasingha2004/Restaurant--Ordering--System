
const { createServer } = require("node:http");
const { io: createClient } = require("socket.io-client");

const { initializeSocket } = require("../dist/sockets/socket");

jest.setTimeout(15000);

describe("Socket.IO Integration Tests", () => {
    let httpServer;
    let socketServer;
    let serverUrl;
    let client;

    beforeAll(async () => {
        process.env.CLIENT_URL = "http://localhost:5173";

        httpServer = createServer();

        socketServer = initializeSocket(httpServer);

        await new Promise((resolve) => {
            httpServer.listen(0, "127.0.0.1", resolve);
        });

        const address = httpServer.address();

        serverUrl = `http://127.0.0.1:${address.port}`;
    });

    afterEach(() => {
        if (client) {
            client.disconnect();
            client = null;
        }
    });

    afterAll(async () => {
        await new Promise((resolve) => {
            socketServer.close(resolve);
        });
    });

    test("allows connection from the configured frontend origin", async () => {
        client = createClient(serverUrl, {
            transports: ["websocket"],
            reconnection: false,
            extraHeaders: {
                Origin: "http://localhost:5173"
            }
        });

        await new Promise((resolve, reject) => {
            client.once("connect", resolve);
            client.once("connect_error", reject);
        });

        expect(client.connected).toBe(true);
    });

    test("rejects connections from an unapproved origin", async () => {
        client = createClient(serverUrl, {
            transports: ["websocket"],
            reconnection: false,
            timeout: 3000,
            extraHeaders: {
                Origin: "https://unauthorized.example"
            }
        });

        await new Promise((resolve) => {
            client.once("connect_error", resolve);
        });

        expect(client.connected).toBe(false);
    });
});
