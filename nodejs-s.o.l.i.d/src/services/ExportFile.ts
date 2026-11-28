import FileExporter from "../interfaces/FileExporter"
import UserAttributes from "../interfaces/types/UserAttributes";

async function exportData(exportType: FileExporter, data: Array<Pick<UserAttributes, "name" | "email">>): Promise<string> {
    return exportType.exportFile(data);
}

export default exportData;
