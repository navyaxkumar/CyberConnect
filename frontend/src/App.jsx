// import { Routes, Route } from "react-router-dom";
// import MainLayout from "./layouts/MainLayout.jsx";
// import AuthLayout from "./layouts/AuthLayout.jsx";
// import ProtectedRoute from "./components/common/ProtectedRoute.jsx";
// import GuestRoute from "./components/common/GuestRoute.jsx";
// import Home from "./pages/Home.jsx";
// import Login from "./pages/Login.jsx";
// import Register from "./pages/Register.jsx";
// import Profile from "./pages/Profile.jsx";
// import NotFound from "./pages/NotFound.jsx";

// export default function App() {
//   return (
//     <Routes>
//       <Route element={<AuthLayout />}>
//         <Route element={<GuestRoute />}>
//           <Route path="/login" element={<Login />} />
//           <Route path="/register" element={<Register />} />
//         </Route>
//       </Route>

//       <Route element={<MainLayout />}>
//         <Route path="/" element={<Home />} />

//         <Route element={<ProtectedRoute />}>
//           <Route path="/profile" element={<Profile />} />
//         </Route>

//         <Route path="*" element={<NotFound />} />
//       </Route>
//     </Routes>
//   );
// }
import { Routes, Route } from "react-router-dom";
import MainLayout from "./layouts/MainLayout.jsx";
import AuthLayout from "./layouts/Authlayout.jsx";
import ProtectedRoute from "./components/common/ProtectedRoute.jsx";
import GuestRoute from "./components/common/GuestRoute.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Profile from "./pages/Profile.jsx";
import PublicProfile from "./pages/PublicProfile.jsx";
import PostDetail from "./pages/PostDetail.jsx";
import PostEditor from "./pages/PostEditor.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
      </Route>

      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/users/:username" element={<PublicProfile />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/posts/new" element={<PostEditor />} />
          <Route path="/posts/:id/edit" element={<PostEditor />} />
        </Route>
        <Route path="/posts/:slug" element={<PostDetail />} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}