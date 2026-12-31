import { FolderIcon, FolderOpenIcon } from "@phosphor-icons/react";
import type { JSX } from "react";

import SettingsContent from "../components/settings-content";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../components/ui/input-group";
import { feedback } from "../feedback";
import { useSettingsStore } from "../store/use-settings-store";

export default function ConvertSettings(): JSX.Element {
  const outputDir = useSettingsStore((s) => s.outputDir);
  const setOutputDir = useSettingsStore((s) => s.setOutputDir);

  const handleSelectDir = async (): Promise<void> => {
    try {
      const dir = await window.electronApi.selectDir();
      if (dir) {
        setOutputDir(dir);
      }
    } catch {
      feedback.message.error("Could not open the folder picker", "select-dir");
    }
  };

  return (
    <div className="flex flex-col gap-3 p-3">
      <Card>
        <CardHeader>
          <CardTitle>Resolution</CardTitle>
          <CardDescription>Choose or add a resolution preset</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsContent type="size" placeholder="1920x1080" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Frame Rate</CardTitle>
          <CardDescription>Choose or add a frame rate preset</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsContent type="frame" placeholder="29.97" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Output Folder</CardTitle>
          <CardDescription>Defaults to the Downloads folder</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <InputGroup className="flex-1">
              <InputGroupAddon align="inline-start">
                <FolderIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                readOnly
                aria-label="Output folder"
                title={outputDir || "Downloads"}
                value={outputDir}
                placeholder="Downloads"
              />
            </InputGroup>
            <Button
              variant="outline"
              onClick={() => {
                void handleSelectDir();
              }}
            >
              <FolderOpenIcon aria-hidden="true" data-icon="inline-start" />
              Browse
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
