// Give the service worker access to Firebase Messaging.
// Note that you can only use Firebase Messaging here. Other Firebase libraries
// are not available in the service worker.
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAAWjWH55_WogACWc3vNVWrlLrwPYPfgmo",
  authDomain: "swamediaweb.firebaseapp.com",
  databaseURL: "https://swamediaweb-default-rtdb.firebaseio.com",
  projectId: "swamediaweb",
  storageBucket: "swamediaweb.firebasestorage.app",
  messagingSenderId: "70354150749",
  appId: "1:70354150749:web:046e78eb57ce1fe427f4b4"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log(
    '[firebase-messaging-sw.js] Received background message ',
    payload
  );
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/firebase-logo.png'
  };

  self.registration.showNotification(notificationTitle,
    notificationOptions);
});
