import { Request, Response } from "express"
import fs from "fs"
import { ExcelExporter, PdfExporter } from "../classes"
import { exportData, sendEmail } from '../services'
import { IUserRepository } from "../repositories/IUserRepository"
import { IOrderRepository } from "../repositories/IOrderRepository"

// Controllers depend on the repository interfaces only (DIP); the concrete
// implementations are chosen where the app is assembled (src/app.ts).
//
// Errors are not caught here: Express 5 forwards rejected promises to the
// global errorHandler, which returns a generic message and logs the detail.
export const createUserController = (users: IUserRepository, orders: IOrderRepository) => ({
    all: async (req: Request, res: Response) => {
        res.json(await users.findAll())
    },

    find: async (req: Request, res: Response) => {
        res.json(await users.findById(Number(req.params.id)))
    },

    //Task #1 Single Responsibility
    update: async (req: Request, res: Response) => {
        const user = await users.update(Number(req.params.id), req.body)

        // Notify the user whose profile changed, at their own (post-update) address.
        if (user?.email) {
            await sendEmail(user.email, 'Profile Updated', 'Your profile has been updated.')
        }
        res.json({ updated: [user ? 1 : 0] })
    },

    //Task #2 Open/Closed
    exportFile: async (req: Request, res: Response) => {
        const exporter = req.params.type === 'excel' ? new ExcelExporter() : new PdfExporter();
        const filePath = await exportData(exporter, await users.findAll())
        // Stream the file to the (already authorised) caller, then delete it.
        res.download(filePath, `users.${exporter.extension}`, () => {
            fs.promises.unlink(filePath).catch(() => undefined)
        })
    },

    // Task #6 get User Orders
    userOrders: async (req: Request, res: Response) => {
        res.json(await orders.findByUserId(Number(req.params.userId)))
    },
})
