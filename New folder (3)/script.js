let foods = JSON.parse(localStorage.getItem("foods")) || [
    {id:1,name:"Milk",category:"Dairy",quantity:2,purchase:"2026-12-16",expiry:"2026-12-18"},
    {id:2,name:"Apples",category:"Fruits",quantity:5,purchase:"2026-12-15",expiry:"2026-12-25"},
    {id:3,name:"Tomatoes",category:"Vegetables",quantity:3,purchase:"2026-12-14",expiry:"2026-12-17"},
    {id:4,name:"Bread",category:"Other",quantity:1,purchase:"2026-12-15",expiry:"2026-12-16"},
    {id:5,name:"Rice",category:"Grains",quantity:2,purchase:"2026-12-10",expiry:"2027-03-10"}
];

let savedCount = Number(localStorage.getItem("savedCount")) || 0;
let chart;

function saveData() {
    localStorage.setItem("foods", JSON.stringify(foods));
    localStorage.setItem("savedCount", savedCount);
}

function getDays(date) {
    const today = new Date();
    today.setHours(0,0,0,0);
    const expiry = new Date(date + "T00:00:00");
    return Math.ceil((expiry - today) / 86400000);
}

function getStatus(food) {
    const days = getDays(food.expiry);
    if (days < 0) return "Expired";
    if (days <= 3) return "Expiring Soon";
    return "Fresh";
}

function render() {
    const total = foods.length;
    const expired = foods.filter(f => getStatus(f) === "Expired").length;
    const soon = foods.filter(f => getStatus(f) === "Expiring Soon").length;

    document.getElementById("totalItems").textContent = total;
    document.getElementById("expiringItems").textContent = soon;
    document.getElementById("expiredItems").textContent = expired;
    document.getElementById("savedItems").textContent = savedCount;

    displayFoods();
    displayAlerts();
    generateTips();
    updateChart();
}

function displayFoods() {
    const search = document.getElementById("searchFood").value.toLowerCase();

    const filtered = foods.filter(f =>
        f.name.toLowerCase().includes(search) ||
        f.category.toLowerCase().includes(search)
    );

    const table = document.getElementById("foodTable");
    table.innerHTML = "";

    if (filtered.length === 0) {
        table.innerHTML = '<tr><td colspan="6">No food items found.</td></tr>';
        return;
    }

    filtered.forEach(food => {
        const status = getStatus(food);
        let cls = status === "Fresh" ? "fresh" :
                  status === "Expired" ? "expired" : "soon";

        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${escapeHTML(food.name)}</td>
            <td>${escapeHTML(food.category)}</td>
            <td>${food.quantity}</td>
            <td>${food.expiry}</td>
            <td><span class="status ${cls}">${status}</span></td>
            <td>
                <button class="delete-btn" onclick="deleteFood(${food.id})">Delete</button>
            </td>
        `;
        table.appendChild(row);
    });
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;",
        '"':"&quot;", "'":"&#39;"
    })[char]);
}

function showForm() {
    document.getElementById("foodForm").classList.remove("hidden");
}

function hideForm() {
    document.getElementById("foodForm").classList.add("hidden");
}

document.getElementById("addFoodForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const name = document.getElementById("foodName").value.trim();
    const category = document.getElementById("foodCategory").value;
    const quantity = Number(document.getElementById("foodQuantity").value);
    const purchase = document.getElementById("purchaseDate").value;
    const expiry = document.getElementById("expiryDate").value;

    if (!name || !category || quantity < 1 || !purchase || !expiry) {
        alert("Please enter all food details correctly.");
        return;
    }

    if (expiry < purchase) {
        alert("Expiry date cannot be before purchase date.");
        return;
    }

    foods.push({
        id:Date.now(),
        name,
        category,
        quantity,
        purchase,
        expiry
    });

    saveData();
    this.reset();
    hideForm();
    render();
    alert("Food item added successfully!");
});

function deleteFood(id) {
    const food = foods.find(f => f.id === id);
    if (!food) return;

    if (getStatus(food) !== "Expired") {
        savedCount++;
    }

    foods = foods.filter(f => f.id !== id);
    saveData();
    render();
}

function displayAlerts() {
    const alerts = foods.filter(f => getStatus(f) !== "Fresh");
    const container = document.getElementById("alertList");

    if (!alerts.length) {
        container.innerHTML = "<p>No expiry alerts. Your food inventory is fresh!</p>";
        return;
    }

    container.innerHTML = alerts.map(f => {
        const days = getDays(f.expiry);
        const message = days < 0
            ? `Expired ${Math.abs(days)} day(s) ago`
            : days === 0 ? "Expires today" : `Expires in ${days} day(s)`;

        return `<div class="alert-item">
            <strong>${escapeHTML(f.name)}</strong> — ${message}
        </div>`;
    }).join("");
}

function generateTips() {
    const container = document.getElementById("recommendationList");

    const priority = foods
        .filter(f => getDays(f.expiry) >= 0 && getDays(f.expiry) <= 3)
        .sort((a,b) => getDays(a.expiry) - getDays(b.expiry));

    let tips = [];

    if (priority.length) {
        tips.push("Consume " + priority.map(f => f.name).join(", ") + " first because they are nearing expiry.");
    } else {
        tips.push("Your inventory has no food items expiring within the next three days.");
    }

    tips.push("Plan meals using ingredients already available in your inventory.");
    tips.push("Store fruits and vegetables appropriately to maintain freshness.");
    tips.push("Follow the First In, First Out (FIFO) method when using stored food.");

    container.innerHTML = tips.map(t =>
        `<div class="tip-item">🌱 ${escapeHTML(t)}</div>`
    ).join("");
}

function updateChart() {
    const canvas = document.getElementById("foodChart");
    if (!canvas || typeof Chart === "undefined") return;

    const counts = [
        foods.filter(f => getStatus(f) === "Fresh").length,
        foods.filter(f => getStatus(f) === "Expiring Soon").length,
        foods.filter(f => getStatus(f) === "Expired").length
    ];

    if (chart) chart.destroy();

    chart = new Chart(canvas, {
        type:"doughnut",
        data:{
            labels:["Fresh","Expiring Soon","Expired"],
            datasets:[{
                data:counts,
                backgroundColor:["#4b9b69","#e8b34d","#d94c4c"]
            }]
        },
        options:{
            responsive:true,
            maintainAspectRatio:false,
            plugins:{
                legend:{position:"bottom"}
            }
        }
    });
}

document.getElementById("searchFood").addEventListener("input", displayFoods);

function resetDemo() {
    if (!confirm("Reset all demo data?")) return;
    foods = [];
    savedCount = 0;
    saveData();
    render();
}

render();