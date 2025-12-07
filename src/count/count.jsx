import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <h1>Counter: {count}</h1>
      <button onClick={() => setCount(count + 2)}>Add 2</button>
      <button onClick={() => setCount(count - 1)}>Subtract 1</button>
    </div>
  );
}

export default Counter;
