import { dialog } from "electron";

export async function selectDir(): Promise<string> {
  const retVal = await dialog.showOpenDialog({
    title: "Select Output Folder",
    properties: ["openDirectory", "createDirectory"],
  });
  return retVal.canceled ? "" : retVal.filePaths[0];
}
