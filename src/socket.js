import { io } from 'socket.io-client';

const socket = io(process.env.REACT_APP_API_URL, {
  transports: ['websocket', 'polling'],
  withCredentials: true,
  auth: (callback) => callback({
    token: localStorage.getItem('token'),
  }),
});

export default socket;
