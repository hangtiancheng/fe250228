import ReactDOM from "react-dom/client";

import MiniMonitor from "./views/mini-monitor";
import "./assets/main.css";

const root = document.getElementById("app");
if (!root) {
  throw new Error("Missing app root");
}

const renderer = ReactDOM.createRoot(root);
if (window.monitorApi) {
  renderer.render(<MiniMonitor api={window.monitorApi} />);
} else {
  const [{ default: App }, { Toaster }] = await Promise.all([
    import("./app"),
    import("./components/ui/toast"),
  ]);
  renderer.render(
    <Toaster>
      <App />
    </Toaster>,
  );
}
