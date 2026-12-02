import "./App.css";
import { SRP } from "./principles/srp";
import { OCP } from "./principles/OCP";
import { LSP } from "./principles/LSP";
import { ISP } from "./principles/ISP";
import { DIP } from "./principles/DIP";

import { SRP_ADVANCED } from "./advanced/SRP";
import { OCP_ADVANCED } from "./advanced/OCP";
import { LSP_ADVANCED } from "./advanced/LSP";
import { ISP_ADVANCED } from "./advanced/ISP";
import { DIP_ADVANCED } from "./advanced/DIP";

import { ProductListDemo, ServicesProvider } from "./di";

function App() {
  return (
    <div className="flex min-w-full h-full justify-center items-center p-8">
      {/* simple SOLID principles */}
      {/* <SRP /> */}
      {/* <OCP /> */}
      {/* <LSP /> */}
      {/* <ISP /> */}
      {/* <DIP /> */}


      {/* advanced SOLID principles */}
      {/* <SRP_ADVANCED/> */}
      {/* <OCP_ADVANCED/> */}
      {/* <LSP_ADVANCED/> */}
      {/* <ISP_ADVANCED/> */}
      {/* <DIP_ADVANCED/> */}

      {/* dependency injection container (src/di) */}
      <ServicesProvider>
        <ProductListDemo />
      </ServicesProvider>
    </div>
  );
}

export default App;
