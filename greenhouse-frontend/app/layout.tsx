import "./globals.css";
import ReduxProvider from "../store/provider";
import Navbar from "./components/Navbar";

export const metadata = {
  title: "Smart Farm",
  description: "Smart Greenhouse Management",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-gray-900">
        <ReduxProvider>
          <Navbar />
          {children}
        </ReduxProvider>
      </body>
    </html>
  );
}
