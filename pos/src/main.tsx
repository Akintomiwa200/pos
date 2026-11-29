import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AppToaster } from "./components/AppToaster";
import CustomerDisplay from "./screens/customer/CustomerDisplay";
import "./styles/globals.css";

const isCustomerDisplay =
  new URLSearchParams(window.location.search).get("display") === "customer";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isCustomerDisplay ? (
      <CustomerDisplay />
    ) : (
      <>
        <AppToaster />
        <App />
      </>
    )}
  </StrictMode>,
);
