import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import tw from "@tailwindcss/vite";
export default defineConfig({plugins:[react(),tw()],clearScreen:false,server:{port:1430,strictPort:true}});
