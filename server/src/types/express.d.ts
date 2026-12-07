export {};

declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                role: "customer" | "staff" | "admin" | "courier";
            };
        }
    }
}