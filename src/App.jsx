import { BrowserRouter, useRoutes } from "react-router-dom";
import routes from "./routes/routes";

/**
 * App.jsx
 * Keeps the application router in one place.
 * Important PR fix: customer routes must live in src/routes/routes.jsx now,
 * because origin/main removed the old root-level src/routes.jsx file.
 */
const AppRoutes = () => {
  const element = useRoutes(routes);
  return element;
};

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
