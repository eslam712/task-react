import { useState } from "react";
import Counter from "./count/count";
import "./App.css";

function App() {
  const [counter, setCount] = useState(0);

  return (
    <>
      <Counter />
    </>
  );
}

export default App;
