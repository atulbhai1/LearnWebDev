randomNumber1 = Math.floor(Math.random()*6+1)
document.getElementsByClassName("img1")[0].setAttribute("src", "./images/dice"+randomNumber1+".png")
randomNumber2 = Math.floor(Math.random()*6+1)
document.getElementsByClassName("img2")[0].setAttribute("src", "./images/dice"+randomNumber2+".png")

if (randomNumber1>randomNumber2) {
    textContent = "🚩Player 1 Wins!"
}
else if (randomNumber1<randomNumber2) {
    textContent = "Player 2 Wins!🚩"
}
else {
    textContent = "Draw!"
}
document.querySelector("h1").textContent = textContent