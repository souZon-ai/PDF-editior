//////////////PDFを読み込んで表示するステップ
//PDF.js works with Worker
pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let pdfDoc = null; //PDF data
let currentPage = 1;
let scale = 1.0;
let marginMode = "none";
let renderTask = null;

//valiables for pen
const pdfCanvas = document.getElementById("pdfCanvas");
const ctx = pdfCanvas.getContext("2d");

let isDrawing = false;
let currentPen = "pen";

const penSettings = {
    pen: {
        lineWidth: 2,
        strokeStyle: "black",
        globalAlpha: 1.0, //transparency
        lineJoin: "round", //joint between lines
        lineCap: "round" //line edge
    },
    pencil: {
        lineWidth: 1,
        strokeStyle: "#555555",
        globalAlpha: 0.8,
        lineJoin: "round",
        lineCap: "round"
    },
    marker: {
        lineWidth: 15,
        strokeStyle: "yellow",
        globalAlpha: 0.4,
        lineJoin: "round",
        lineCap: "round"

    }
};

//solving a problem -- cannot draw on across PDF and margin
const overlayCanvas = document.getElementById("overlayCanvas");
const overlayCtx = overlayCanvas.getContext("2d");

//valiables for margin
const leftMargin = document.getElementById("leftMargin");
const rightMargin = document.getElementById("rightMargin");

const BASE_MARGIN_WIDTH = 300; //px

//valiable for changing PDF position
const viewerContainer = document.getElementById("viewerContainer");

//valiables for zoom in and out
const zoomIn = document.getElementById("zoomIn");
const zoomOut = document.getElementById("zoomOut");
const zoomInfo = document.getElementById("zoomInfo");

const ZOOM_STEP = 0.1;// 10%
const ZOOM_MAX = 3.0;//300%
const ZOOM_MIN = 0.5;//50%

////////////////////ページめくり機能
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const pageInfo = document.getElementById("pageInfo");


//saving each page
const overlayData = {};



//aquiring HTML data
const fileInput = document.getElementById("fileInput");


//reading PDF file
fileInput.addEventListener("change", function(event){
    //The file that is chosen at first
    const file = event.target.files[0];
    if(!file) return;

    //reading content of file
    const reader = new FileReader();
    
    //process way after reading file
    reader.onload = function(e){
        const typedArray = new Uint8Array(e.target.result);

        //passing PDF data to PDF.js and PDF.js analyze it
        pdfjsLib.getDocument(typedArray).promise.then(function(pdf){
            pdfDoc = pdf;
            currentPage = 1;
            renderPage(currentPage); //displaying curent page
        });
    };

    //reading PDF file. after this, onload is called
    reader.readAsArrayBuffer(file);
});


prevBtn.addEventListener("click", function(){
    if(currentPage <= 1) return;
    saveOverlayData();
    currentPage --;
    renderPage(currentPage);
});

nextBtn.addEventListener("click", function(){
    if(currentPage >= pdfDoc.numPages) return;
    saveOverlayData();
    currentPage ++;
    renderPage(currentPage);
});


////////////drawing

//querySelectorAll is to aquire elements that have the same class
const penBtns = document.querySelectorAll(".penBtn");

penBtns.forEach(function(btn){
    btn.addEventListener("click", function(){
        if(btn.id === "pen1") currentPen = "pen";
        if(btn.id === "pen2") currentPen = "pencil";
        if(btn.id === "pen3") currentPen = "marker";
    });
});

document.getElementById("eraserBtn").addEventListener("click", function(){
    currentPen = "eraser";
});

//When pen is pushed
overlayCanvas.addEventListener("mousedown", function(e){
    isDrawing = true;

    applyPenSettingsTo(overlayCtx);
    overlayCtx.beginPath();//declaring new line

    const pos = getPosOn(e, overlayCanvas);//position on the canvas
    overlayCtx.moveTo(pos.x, pos.y);//moving pen to the position
});

//When pen moves
overlayCanvas.addEventListener("mousemove", function(e){
    if(!isDrawing) return;

    const pos = getPosOn(e, overlayCanvas);

    if(currentPen === "eraser"){
        overlayCtx.clearRect(pos.x - 10, pos.y - 10, 20, 20)
    }
    else{
        overlayCtx.lineTo(pos.x, pos.y);
        overlayCtx.stroke();
    }
});

//When pen is away
overlayCanvas.addEventListener("mouseup", function(){
    isDrawing = false;
});
overlayCanvas.addEventListener("mouseleave", function(){
    isDrawing = false;
});

//applying the kind of the pen////////////////////////////

///////////////processing of margin button
// scaleに応じた余白幅を返す関数
function getMarginWidth() {
    return Math.round(BASE_MARGIN_WIDTH * scale);
}

function updateMarginSize(){
    const h = pdfCanvas.height + "px";
    const w = getMarginWidth() + "px";

    if(marginMode === "left"){
        leftMargin.style.width = w;
        leftMargin.style.height = h;
    }
    if(marginMode === "right"){
        rightMargin.style.width = w;
        rightMargin.style.height = h;
    }

    updateOverlaySize();    
}

function updateOverlaySize(){
    const wrapper = document.getElementById("innerWrapper");
    const rect = wrapper.getBoundingClientRect();
    overlayCanvas.width = rect.width;
    overlayCanvas.height = rect.height;
}

document.getElementById("marginLeft").addEventListener("click", function(){
    if(marginMode === "left"){//if the margin is already displayed
        leftMargin.classList.add("hidden");
        marginMode = "none";
    }
    else{
        rightMargin.classList.add("hidden");
        leftMargin.classList.remove("hidden");
        marginMode = "left";
        updateMarginSize();
    }
    updateOverlaySize();
});

document.getElementById("marginRight").addEventListener("click", function(){
    if(marginMode === "right"){//if the margin is already displayed
        rightMargin.classList.add("hidden");
        marginMode = "none";
    }
    else{
        leftMargin.classList.add("hidden");
        rightMargin.classList.remove("hidden");
        marginMode = "right";
        updateMarginSize();
    }
    updateOverlaySize();
});

////////////////changing PDF position
document.getElementById("posLeft").addEventListener("click", function(){
    viewerContainer.style.justifyContent = "flex-start";
});

document.getElementById("posCenter").addEventListener("click", function(){
    viewerContainer.style.justifyContent = "center";
});

document.getElementById("posRight").addEventListener("click", function(){
    viewerContainer.style.justifyContent = "flex-end";
});

////////////////////////changing PDF size 

zoomIn.addEventListener("click", function(){
    if(scale >= ZOOM_MAX) return;

    scale = parseFloat((scale + ZOOM_STEP).toFixed(1));//toFixed(1) -> 少数第1に丸める
    updateZoom();
});

zoomOut.addEventListener("click", function(){
    if(scale <= ZOOM_MIN) return;

    scale = parseFloat((scale - ZOOM_STEP).toFixed(1));//toFixed(1) -> 少数第1に丸める
    updateZoom();
});

function updateZoom(){
    zoomInfo.textContent = `${Math.round(scale * 100)}%`;

    if(pdfDoc){
        renderPage(currentPage);

        setTimeout(function(){
            updateMarginSize();
            updateOverlaySize();
        }, 200);
    }
}

///////////////saving each page
function saveOverlayData(){
    overlayData[currentPage] = overlayCanvas.toDataURL("image/png");//toDataURL is to change canvas data to an image
}

function restoreOverlayData(pageNum){
    if(overlayData[pageNum]){
        const img = new Image();
        img.onload = function(){
            overlayCtx.drawImage(img, 0, 0);
        }

        img.src = overlayData[pageNum];
    }
}


///////////////displaying curent page

function renderPage(pageNum){
    const startRender = function(){
        pdfDoc.getPage(pageNum).then(function(page){
            //page size
            const viewport = page.getViewport({scale: scale});

            //fit canvas size to PDF page size
            pdfCanvas.width = viewport.width;
            pdfCanvas.height = viewport.height;

            renderTask = page.render({
                canvasContext: ctx, //canvas that is drawn
                viewport: viewport //size
            });

            renderTask.promise.then(function(){
                renderTask = null;
                updateMarginSize();
                updateOverlaySize();
                restoreOverlayData(pageNum);
                pageInfo.textContent = `ページ ${pageNum} / ${pdfDoc.numPages}`;
            }).catch(function(err){//if cancel is chosen, ignoring error
                if(err.name === "RenderingCancelledException") return;
                console.error(err);
            });
        });
    };

    if(renderTask){
        renderTask.cancel();
        setTimeout(startRender, 50);
    }
    else{
        startRender();
    }
}




///////////////saving PDF
document.getElementById("saveBtn").addEventListener("click", async function(){//async nearly equals "then".
    if(!pdfDoc){
        alert("PDF isn't open");
        return;
    }

    saveOverlayData();

    const file = document.getElementById("fileInput").files[0];
    const arrayBuffer = await file.arrayBuffer();

    const pdfLibDoc = await PDFLib.PDFDocument.load(arrayBuffer); //reading PDF in a shape of being able to edit
    const pages = pdfLibDoc.getPages(); //processing all pages

    for(let i = 0; i < pages.length; i++){
        const page = pages[i];
        const{width, height} = page.getSize();

        const marginPt = BASE_MARGIN_WIDTH;//変更した.

        if(marginMode === "left"){
            page.setSize(width + marginPt, height);//changing PDF size to the one that has margin
            page.translateContent(marginPt, 0);//shifting PDF on the right side (margin is on the left side)
        }
        else if(marginMode === "right"){
            page.setSize(width + marginPt, height);//dont need traslateContent Bc PDF is basically on the left side
        }
    }

    if(overlayData[currentPage]){
        const currentPageObj = pdfLibDoc.getPages()[currentPage - 1];
        const {width, height} = currentPageObj.getSize();
        const overlayImage = await pdfLibDoc.embedPng(overlayData[currentPage]);

        currentPageObj.drawImage(overlayImage, {
            x: 0,
            y: 0,
            width: width,
            height: height,
        });
    }
    const pdfBytes = await pdfLibDoc.save();//changing PDF to bite info
    const blob = new Blob([pdfBytes], {type: "application/pdf"});//blob is a object that use binary data on the bruwser
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "edited.pdf";
    link.click();
    URL.revokeObjectURL(link.href);
});

///////////////////////////////helper function
function getPosOn(e, canvas){
    const rect = canvas.getBoundingClientRect();
    return{
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
    };
}

function applyPenSettingsTo(targetCtx){
    if(currentPen === "eraser") return;

    const settings = penSettings[currentPen];
    targetCtx.lineWidth   = settings.lineWidth;
    targetCtx.strokeStyle = settings.strokeStyle;
    targetCtx.globalAlpha = settings.globalAlpha;
    targetCtx.lineJoin    = settings.lineJoin;
    targetCtx.lineCap     = settings.lineCap;
}