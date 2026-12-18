import { type BrowserWindow, dialog } from "electron";

export async function selectDir(window: BrowserWindow): Promise<string> {
  const retVal = await dialog.showOpenDialog(window, {
    title: "Select Output Folder",
    properties: ["openDirectory", "createDirectory"],
  });
  return retVal.canceled ? "" : retVal.filePaths[0];
}
