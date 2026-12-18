import { Nav, Navbar, NavLink } from "react-bootstrap";
import { Link } from "react-router-dom";


const Navigation = () => {
    return (
            <Navbar collapseOnSelect expand="sm" bg="dark" variant="dark">
                <div className="container">
                    <Navbar.Toggle aria-controls="navbarScroll" data-bs-toggle="collapse" data-bs-target="#navbarScroll" />
                    <Navbar.Collapse id="navbarScroll">
                        <Nav>
                            <NavLink  eventKey="1" as={Link} to="/">Home</NavLink>
                            <NavLink  eventKey="2" as={Link} to="/events">Carros</NavLink>
                            <NavLink  eventKey="3" as={Link} to="/users">Utilizadores</NavLink>
                        </Nav>
                    </Navbar.Collapse>
                    
                </div>
            </Navbar>
    );
}
export default Navigation;
