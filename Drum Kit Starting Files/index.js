

for (const child of document.getElementsByClassName("set")[0].children){
    child.addEventListener("click", function () {
        alert("click");
    });
}