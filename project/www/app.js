const button = document.getElementById("actionBtn");
const message = document.getElementById("message");

button.addEventListener("click", () => {
  message.textContent = "Votre application fonctionne correctement !";
});

window.addEventListener("load", () => {
  console.log("App Web Site démarrée.");
});
