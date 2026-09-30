console.log("Host:", window.location.hostname);

console.log("origin:", window.location.origin);


export const environment = {
  production: true,
  apiBaseUrl: `${window.location.origin}/online-test`,
  videoApiBaseUrl: `${window.location.origin}/video-api`
};

// console.log("Host:", window.location.hostname);

// console.log("origin:", window.location.origin);

// export const environment = {
//   production: true,
//   // apiBaseUrl: 'https://ai-exam-backend-code-production.up.railway.app'
//   apiBaseUrl: 'http://localhost:8000'
//   // apiBaseUrl: 'http://172.16.1.40:8000'
// };