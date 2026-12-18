import './App.css';

import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.css';
import Navigation from "./components/Navigation";
import Home from "./pages/Home";
import Events from "./pages/Events";
import Users from "./pages/Users";
import CreateUser from "./pages/CreateUser";
import User from "./pages/User";
import Event from "./pages/Event";
import Footer from './components/Footer';

function App() {
  return (
    <div className="App">
      <Router>
        <Navigation />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/events" element={<Events />} />
          <Route path="/users" element={<Users />} />
          <Route path="/users/new" element={<CreateUser />} />
          <Route path="/user/:id" element={<User />} />
          <Route path="/event/:id" element={<Event />} />
          <Route path="/events/:id" element={<Event />} />
        </Routes>
        <Footer />
      </Router>
    </div>
    
  );
}

export default App;
