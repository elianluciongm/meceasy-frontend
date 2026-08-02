import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import "../styles/admin.css";

function AdminLayout() {
    return (
        <div className="admin-layout">
            <Sidebar />

            <main className="admin-main">
                <section className="admin-content">
                    <Outlet />
                </section>
            </main>
        </div>
    );
}

export default AdminLayout;