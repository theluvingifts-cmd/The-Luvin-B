
// config/firebase.ts
// Fix: Use standard modular imports for Firebase v9+
import { initializeApp } from "firebase/app";
// Import initializeFirestore from the modular SDK subpath
import { initializeFirestore } from "firebase/firestore"; 
// Fix: Ensure modular import for auth works by using consistent single quotes and path
import { getAuth } from 'firebase/auth';
import { getStorage } from "firebase/storage";

// Bản xem thử có thể trỏ sang dự án Firebase thử nghiệm bằng VITE_FIREBASE_CONFIG (JSON); web thật không đặt biến này
const testConfig = (import.meta as any).env?.VITE_FIREBASE_CONFIG;

// Config của bạn
export const firebaseConfig = testConfig ? JSON.parse(testConfig) : {
  apiKey: "AIzaSyCEEblAsaEQPDGeEO7PLrzDLfpa7Z8O1ss",
  authDomain: "the-luvin.firebaseapp.com",
  projectId: "the-luvin",
  // CẬP NHẬT: Tên bucket khớp với hiển thị trên Firebase Console của bạn
  storageBucket: "the-luvin.firebasestorage.app",
  messagingSenderId: "280180645664",
  appId: "1:280180645664:web:616b7a84d214629e064145",
  measurementId: "G-1E58PMLPRP"
};

// Fix: Direct initialization as per modular SDK v9+
const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});
export const auth = getAuth(app);
export const storage = getStorage(app);
