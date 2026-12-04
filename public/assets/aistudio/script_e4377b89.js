
/* =========================================================
   SMART BUSINESS MANAGER
   COMPLETE JAVASCRIPT
   PRODUCT + STOCK + MONEY
   Stock and Money are completely independent.
========================================================= */


/* =========================================================
   1. GLOBAL SETTINGS AND STORAGE
========================================================= */

const $ = id => document.getElementById(id);

const MONTHS = [
    "January", "February", "March", "April",
    "May", "June", "July", "August",
    "September", "October", "November", "December"
];

const STORAGE_KEYS = {
    products: "sbm_products_v1",
    opening: "sbm_opening_stock_v1",
    purchases: "sbm_purchase_stock_v1",
    closing: "sbm_closing_stock_v1",
    expenses: "sbm_expenses_v1",
    sales: "sbm_sales_v1",
    purchaseValues: "sbm_purchase_values_v1",
    profits: "sbm_profit_history_v1"
};

function loadData(key, fallback = []) {
    try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : fallback;
    } catch (error) {
        console.error("Storage error:", error);
        return fallback;
    }
}

function saveData(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
        console.error("Could not save data:", error);
        alert("Data could not be saved. Browser storage may be full.");
    }
}

let products = loadData(STORAGE_KEYS.products);
let openingStockList = loadData(STORAGE_KEYS.opening);
let purchaseStockList = loadData(STORAGE_KEYS.purchases);
let closingStockList = loadData(STORAGE_KEYS.closing);

let expenseList = loadData(STORAGE_KEYS.expenses);
let salesList = loadData(STORAGE_KEYS.sales);
let purchaseValueList = loadData(STORAGE_KEYS.purchaseValues);
let profitHistoryList = loadData(STORAGE_KEYS.profits);

if (!Array.isArray(products)) products = [];
if (!Array.isArray(openingStockList)) openingStockList = [];
if (!Array.isArray(purchaseStockList)) purchaseStockList = [];
if (!Array.isArray(closingStockList)) closingStockList = [];
if (!Array.isArray(expenseList)) expenseList = [];
if (!Array.isArray(salesList)) salesList = [];
if (!Array.isArray(purchaseValueList)) purchaseValueList = [];
if (!Array.isArray(profitHistoryList)) profitHistoryList = [];

let currentModule = "product";

let selectedStockYear = 2026;
let selectedStockMonth = "November";

let selectedMoneyYear = 2026;
let selectedMoneyMonth = "November";

let productChartInstance = null;
let moneyChartInstance = null;

let purchaseValueRowCounter = 0;
let calculatedProfit = null;

const uid = () =>
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);

const number = value => {
    const result = Number(value);
    return Number.isFinite(result) ? result : 0;
};

function money(value) {
    return "₹" + number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
}

function setValue(id, value) {
    const element = $(id);
    if (element) element.value = value;
}

function addListener(id, event, callback) {
    const element = $(id);
    if (element) element.addEventListener(event, callback);
}

function saveProducts() {
    saveData(STORAGE_KEYS.products, products);
}

function saveOpeningStockData() {
    saveData(STORAGE_KEYS.opening, openingStockList);
}

function savePurchaseStockData() {
    saveData(STORAGE_KEYS.purchases, purchaseStockList);
}

function saveClosingStockData() {
    saveData(STORAGE_KEYS.closing, closingStockList);
}

function saveExpenses() {
    saveData(STORAGE_KEYS.expenses, expenseList);
}

function saveSales() {
    saveData(STORAGE_KEYS.sales, salesList);
}

function savePurchaseValues() {
    saveData(STORAGE_KEYS.purchaseValues, purchaseValueList);
}

function saveProfitHistory() {
    saveData(STORAGE_KEYS.profits, profitHistoryList);
}

function monthNumber(monthName) {
    if (typeof monthName === "number") {
        return monthName + 1;
    }

    const numeric = Number(monthName);

    if (
        monthName !== "" &&
        Number.isFinite(numeric) &&
        numeric >= 0 &&
        numeric <= 11
    ) {
        return numeric + 1;
    }

    return MONTHS.indexOf(monthName) + 1;
}

function getMonthName(value) {
    if (typeof value === "number") {
        return MONTHS[value] || MONTHS[new Date().getMonth()];
    }

    const numeric = Number(value);

    if (
        value !== "" &&
        Number.isFinite(numeric) &&
        numeric >= 0 &&
        numeric <= 11
    ) {
        return MONTHS[numeric];
    }

    return MONTHS.includes(value)
        ? value
        : MONTHS[new Date().getMonth()];
}

function getPeriodKey(year, month) {
    return `${Number(year)}-${String(monthNumber(month)).padStart(2, "0")}`;
}

function dateBelongsToPeriod(date, year, month) {
    if (!date) return false;

    const d = new Date(date + "T00:00:00");

    return (
        d.getFullYear() === Number(year) &&
        d.getMonth() + 1 === monthNumber(month)
    );
}

function todayString() {
    const today = new Date();

    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
}


/* =========================================================
   2. NAVIGATION
========================================================= */

const MODULE_MENUS = {
    product: {
        title: "PRODUCT",
        views: [
            { label: "Dashboard", id: "prodViewDashboard" },
            { label: "Product List", id: "prodViewList" }
        ]
    },

    stock: {
        title: "STOCK",
        views: [
            { label: "Dashboard", id: "stockViewDashboard" },
            { label: "Opening Stock", id: "stockViewOpening" },
            { label: "Purchase Stock", id: "stockViewPurchase" },
            { label: "Closing Stock", id: "stockViewClosing" },
            { label: "Out of Stock", id: "stockViewOut" }
        ]
    },

    money: {
        title: "MONEY",
        views: [
            { label: "Dashboard", id: "moneyDashboard" },
            { label: "Expense", id: "moneyExpense" },
            { label: "Sales", id: "moneySales" },
            { label: "Opening Value", id: "moneyOpening" },
            { label: "Purchase Value", id: "moneyPurchase" },
            { label: "Closing Value", id: "moneyClosing" },
            { label: "Net Profit", id: "moneyNetProfit" }
        ]
    }
};

function enterModule(moduleName) {
    if (!MODULE_MENUS[moduleName]) return;

    currentModule = moduleName;

    if ($("homeScreen")) $("homeScreen").style.display = "none";
    if ($("workspaceScreen")) $("workspaceScreen").style.display = "flex";

    Object.keys(MODULE_MENUS).forEach(name => {
        const moduleId =
            "module" + name.charAt(0).toUpperCase() + name.slice(1);

        const module = $(moduleId);

        if (module) {
            module.style.display = name === moduleName ? "block" : "none";
        }
    });

    const config = MODULE_MENUS[moduleName];

    setText("moduleTitle", config.title);

    renderSidebarMenu(moduleName);
    activateModuleView(0);

    if (moduleName === "product") {
        renderProductTable();
        updateProductDashboard();
    }

    if (moduleName === "stock") {
        applyMasterPeriod();
    }

    if (moduleName === "money") {
        applyMoneyPeriod();
    }
}

function goHome() {
    if ($("homeScreen")) $("homeScreen").style.display = "flex";
    if ($("workspaceScreen")) $("workspaceScreen").style.display = "none";

    Object.keys(MODULE_MENUS).forEach(name => {
        const moduleId =
            "module" + name.charAt(0).toUpperCase() + name.slice(1);

        const module = $(moduleId);
        if (module) module.style.display = "none";
    });
}

function renderSidebarMenu(moduleName) {
    const config = MODULE_MENUS[moduleName];
    const menu = $("sidebarMenuList");

    if (!config || !menu) return;

    menu.innerHTML = config.views.map((view, index) => `
        <li>
            <button
                type="button"
                class="${index === 0 ? "active" : ""}"
                onclick="activateModuleView(${index})">
                ${escapeHTML(view.label)}
            </button>
        </li>
    `).join("");
}

function activateModuleView(index) {
    const config = MODULE_MENUS[currentModule];

    if (!config || !config.views[index]) return;

    config.views.forEach((view, i) => {
        const section = $(view.id);

        if (section) {
            section.classList.toggle("active", i === index);
        }
    });

    document.querySelectorAll("#sidebarMenuList button").forEach(
        (button, i) => {
            button.classList.toggle("active", i === index);
        }
    );

    if (currentModule === "product") {
        if (index === 0) updateProductDashboard();
        if (index === 1) renderProductTable();
    }

    if (currentModule === "stock") {
        renderStockData();
    }

    if (currentModule === "money") {
        renderMoneyData();
    }
}

// Compatibility function for older navigation calls.
function activateMoneyMenuByIndex(index) {
    if (currentModule !== "money") {
        enterModule("money");
    }

    activateModuleView(index);
}


/* =========================================================
   3. PRODUCT MANAGEMENT
========================================================= */

function resetProductForm() {
    setValue("editProductId", "");
    setValue("prodCategory", "");
    setValue("prodCompany", "");
    setValue("prodName", "");
    setValue("prodUnit", "Pcs");

    setText("productFormTitle", "Add Product");
}

function saveProduct() {
    const id = $("editProductId")?.value || "";

    const category = $("prodCategory")?.value.trim() || "";
    const company = $("prodCompany")?.value.trim() || "";
    const name = $("prodName")?.value.trim() || "";
    const unit = $("prodUnit")?.value || "Pcs";

    if (!category || !company || !name) {
        return alert("Please enter Category, Company and Product Name.");
    }

    if (id) {
        const product = products.find(item => item.id === id);

        if (product) {
            product.category = category;
            product.company = company;
            product.name = name;
            product.unit = unit;
        }
    } else {
        products.push({
            id: uid(),
            category,
            company,
            name,
            unit,
            createdAt: new Date().toISOString()
        });
    }

    saveProducts();

    resetProductForm();
    renderProductTable();
    updateProductDashboard();

    // Product module feeds the Stock product dropdowns.
    refreshProductDropdowns();
    renderStockData();

    alert("Product saved successfully.");
}

function editProduct(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;

    setValue("editProductId", product.id);
    setValue("prodCategory", product.category);
    setValue("prodCompany", product.company);
    setValue("prodName", product.name);
    setValue("prodUnit", product.unit);

    setText("productFormTitle", "Update Product");

    if (currentModule !== "product") {
        enterModule("product");
    }

    activateModuleView(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteProduct(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;

    if (!confirm(`Delete ${product.name}?`)) return;

    products = products.filter(item => item.id !== id);

    saveProducts();
    renderProductTable();
    updateProductDashboard();
    refreshProductDropdowns();
    renderStockData();
}

function renderProductTable() {
    const tbody = $("productTableBody");
    if (!tbody) return;

    const search = ($("searchProduct")?.value || "").toLowerCase();

    const filtered = products.filter(product => {
        const text = [
            product.category,
            product.company,
            product.name,
            product.unit
        ].join(" ").toLowerCase();

        return text.includes(search);
    });

    tbody.innerHTML = filtered.length
        ? filtered.map(product => `
            <tr>
                <td>${escapeHTML(product.category)}</td>
                <td>${escapeHTML(product.company)}</td>
                <td><strong>${escapeHTML(product.name)}</strong></td>
                <td>${escapeHTML(product.unit)}</td>
                <td>
                    <button class="action-btn btn-edit"
                        onclick="editProduct('${product.id}')">
                        Edit
                    </button>

                    <button class="action-btn btn-delete"
                        onclick="deleteProduct('${product.id}')">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="5" class="empty">No products found.</td></tr>`;
}

function updateProductDashboard() {
    setText("totalProductsCount", products.length);

    const categories = new Set(products.map(item => item.category));
    const companies = new Set(products.map(item => item.company));

    setText("totalCategoriesCount", categories.size);
    setText("totalCompaniesCount", companies.size);

    renderProductChart();
}

function renderProductChart() {
    const canvas = $("productChart");

    if (!canvas || typeof Chart === "undefined") return;

    const categoryCounts = {};

    products.forEach(product => {
        categoryCounts[product.category] =
            (categoryCounts[product.category] || 0) + 1;
    });

    if (productChartInstance) {
        productChartInstance.destroy();
    }

    productChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: Object.keys(categoryCounts),
            datasets: [{
                label: "Products",
                data: Object.values(categoryCounts),
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: "bottom" }
            }
        }
    });
}


/* =========================================================
   4. PRODUCT DROPDOWNS FOR STOCK
========================================================= */

function refreshProductDropdowns() {
    const dropdownIds = [
        "opProductSelect",
        "purProductSelect",
        "clsProductSelect"
    ];

    dropdownIds.forEach(id => {
        const select = $(id);
        if (!select) return;

        const previous = select.value;

        select.innerHTML = `
            <option value="">Select Product</option>
            ${products.map(product => `
                <option value="${escapeHTML(product.id)}">
                    ${escapeHTML(product.name)} (${escapeHTML(product.company)})
                </option>
            `).join("")}
        `;

        if (products.some(product => product.id === previous)) {
            select.value = previous;
        }
    });

    updateUnitLabel("op");
    updateUnitLabel("pur");
    updateUnitLabel("cls");
}

function updateUnitLabel(type) {
    const map = {
        op: ["opProductSelect", "opUnitLabel"],
        pur: ["purProductSelect", "purUnitLabel"],
        cls: ["clsProductSelect", "clsUnitLabel"]
    };

    const ids = map[type];
    if (!ids) return;

    const product = products.find(
        item => item.id === $(ids[0])?.value
    );

    setText(ids[1], product?.unit || "Pcs");
}

function getProductName(productId) {
    const product = products.find(item => item.id === productId);
    return product ? product.name : "Unknown Product";
}

function getProductUnit(productId) {
    const product = products.find(item => item.id === productId);
    return product ? product.unit : "";
}

/* =========================================================
   5. EXCEL PRODUCT IMPORT SYSTEM
   AUTO ADD + DUPLICATE WARNING + UPDATE / SKIP
   EXISTING PRODUCT DATABASE PRESERVED
========================================================= */

let productExcelRows = [];
let productExcelReady = false;


/* ---------- LOAD EXCEL LIBRARY ---------- */

function loadProductExcelLibrary() {

    return new Promise((resolve, reject) => {

        if (window.XLSX) {
            resolve();
            return;
        }

        const existingScript = document.getElementById(
            "productExcelLibrary"
        );

        if (existingScript) {

            existingScript.addEventListener("load", () => {
                resolve();
            }, { once: true });

            existingScript.addEventListener("error", () => {
                reject(new Error("Excel library loading failed."));
            }, { once: true });

            return;
        }

        const script = document.createElement("script");

        script.id = "productExcelLibrary";

        script.src =
            "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";

        script.onload = resolve;

        script.onerror = () => {
            reject(new Error("Unable to load Excel library."));
        };

        document.head.appendChild(script);

    });
}


/* ---------- NORMALIZE EXCEL HEADER ---------- */

function normalizeExcelHeader(value) {

    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}


/* ---------- FIND EXCEL COLUMN ---------- */

function getExcelColumn(row, possibleNames) {

    const keys = Object.keys(row);

    for (const name of possibleNames) {

        const expected = normalizeExcelHeader(name);

        const found = keys.find(key =>
            normalizeExcelHeader(key) === expected
        );

        if (found !== undefined) {
            return String(row[found] ?? "").trim();
        }
    }

    return "";
}


/* ---------- PRODUCT DUPLICATE KEY ---------- */

function getExcelProductKey(name, company) {

    return [
        String(company || "").trim().toLowerCase(),
        String(name || "").trim().toLowerCase()
    ].join("|||");
}


/* ---------- HANDLE EXCEL FILE ---------- */

async function handleProductExcel(event) {

    const file = event.target.files?.[0];

    if (!file) return;

    const fileName = $("excelFileName");

    if (fileName) {
        fileName.textContent = "Loading: " + file.name;
    }

    try {

        await loadProductExcelLibrary();

        const buffer = await file.arrayBuffer();

        const workbook = XLSX.read(buffer, {
            type: "array"
        });

        if (!workbook.SheetNames.length) {
            throw new Error("No worksheet found.");
        }

        const sheet = workbook.Sheets[
            workbook.SheetNames[0]
        ];

        const rawRows = XLSX.utils.sheet_to_json(sheet, {
            defval: "",
            raw: false
        });

        if (!rawRows.length) {
            throw new Error("Excel file contains no product records.");
        }

        productExcelRows = [];

        const seenKeys = new Set();

        rawRows.forEach((row, index) => {

            const category = getExcelColumn(row, [
                "Category",
                "Product Category"
            ]);

            const company = getExcelColumn(row, [
                "Company",
                "Company Name",
                "Manufacturer"
            ]);

            const name = getExcelColumn(row, [
                "Product Name",
                "Product",
                "Name",
                "Item Name"
            ]);

            const unit = getExcelColumn(row, [
                "Unit",
                "Measurement Unit"
            ]) || "Pcs";

            const productRow = {

                rowNumber: index + 2,

                category,
                company,
                name,
                unit,

                error: "",

                duplicate: false,

                action: "skip"

            };


            // VALIDATION

            if (!category || !company || !name) {

                productRow.error =
                    "Category, Company or Product Name missing.";

                productExcelRows.push(productRow);

                return;
            }


            // CHECK EXISTING PRODUCT

            const key = getExcelProductKey(name, company);

            const existing = products.find(item =>
                getExcelProductKey(
                    item.name,
                    item.company
                ) === key
            );

            // Check duplicate in existing database or same Excel file

            if (existing || seenKeys.has(key)) {

                productRow.duplicate = true;

                productRow.action = "skip";

            } else {

                productRow.duplicate = false;

                productRow.action = "add";
            }

            seenKeys.add(key);

            productExcelRows.push(productRow);

        });


        productExcelReady = true;

        if (fileName) {
            fileName.textContent =
                "Selected File: " + file.name;
        }

        renderProductExcelPreview();

    } catch (error) {

        console.error("Product Excel Error:", error);

        productExcelRows = [];

        productExcelReady = false;

        alert(
            "Excel Import Error: " + error.message
        );

        if (fileName) {
            fileName.textContent = "";
        }
    }
}


/* ---------- RENDER EXCEL PREVIEW ---------- */

function renderProductExcelPreview() {

    const preview = $("excelImportPreview");
    const tbody = $("excelPreviewBody");

    if (!preview || !tbody) return;

    preview.style.display = "block";

    const total = productExcelRows.length;

    const newCount = productExcelRows.filter(row =>
        !row.error && !row.duplicate
    ).length;

    const duplicateCount = productExcelRows.filter(row =>
        !row.error && row.duplicate
    ).length;

    const errorCount = productExcelRows.filter(row =>
        row.error
    ).length;


    setText("excelTotalRows", total);
    setText("excelNewRows", newCount);
    setText("excelDuplicateRows", duplicateCount);
    setText("excelErrorRows", errorCount);


    tbody.innerHTML = productExcelRows.map((row, index) => {

        let status = "";
        let actionHTML = "";

        if (row.error) {

            status = `
                <span class="excel-status-error">
                    Error
                </span>
            `;

            actionHTML = "-";

        } else if (row.duplicate) {

            status = `
                <span class="excel-status-duplicate">
                    Duplicate
                </span>
            `;

            actionHTML = `
                <select
                    onchange="changeExcelProductAction(${index}, this.value)">

                    <option value="skip"
                        ${row.action === "skip" ? "selected" : ""}>
                        Skip
                    </option>

                    <option value="update"
                        ${row.action === "update" ? "selected" : ""}>
                        Update
                    </option>

                </select>
            `;

        } else {

            status = `
                <span class="excel-status-new">
                    New
                </span>
            `;

            actionHTML = `
                <span class="excel-status-new">
                    Add
                </span>
            `;
        }

        return `
            <tr>
                <td>${escapeHTML(row.category)}</td>
                <td>${escapeHTML(row.company)}</td>
                <td>${escapeHTML(row.name)}</td>
                <td>${escapeHTML(row.unit)}</td>
                <td>${status}</td>
                <td>${actionHTML}</td>
            </tr>
        `;

    }).join("");

}


/* ---------- CHANGE DUPLICATE ACTION ---------- */

function changeExcelProductAction(index, action) {

    if (!productExcelRows[index]) return;

    if (!["update", "skip"].includes(action)) return;

    productExcelRows[index].action = action;

}


/* ---------- IMPORT EXCEL PRODUCTS ---------- */

function importExcelProducts() {

    if (!productExcelReady || !productExcelRows.length) {

        return alert("Please upload a valid Excel file first.");
    }


    const validRows = productExcelRows.filter(row =>
        !row.error
    );

    if (!validRows.length) {

        return alert("No valid products available to import.");
    }


    const addCount = validRows.filter(row =>
        !row.duplicate
    ).length;

    const updateCount = validRows.filter(row =>
        row.duplicate && row.action === "update"
    ).length;

    const skipCount = validRows.filter(row =>
        row.duplicate && row.action === "skip"
    ).length;


    if (!confirm(
        "Confirm Product Import?\n\n" +
        "New Products: " + addCount + "\n" +
        "Update Products: " + updateCount + "\n" +
        "Skip Products: " + skipCount + "\n" +
        "Errors: " + productExcelRows.filter(row => row.error).length
    )) {
        return;
    }


    let added = 0;
    let updated = 0;
    let skipped = 0;
    let errors = 0;


    productExcelRows.forEach(row => {

        if (row.error) {
            errors++;
            return;
        }


        try {

            const key = getExcelProductKey(
                row.name,
                row.company
            );


            // FIND EXISTING PRODUCT

            const existing = products.find(item =>
                getExcelProductKey(
                    item.name,
                    item.company
                ) === key
            );


            // DUPLICATE WARNING: SKIP

            if (row.duplicate && row.action === "skip") {

                skipped++;

                return;
            }


            // UPDATE EXISTING PRODUCT

            if (existing) {

                if (row.action !== "update") {

                    skipped++;

                    return;
                }

                existing.category = row.category;
                existing.company = row.company;
                existing.name = row.name;
                existing.unit = row.unit;

                updated++;

            } else {

                // ADD NEW PRODUCT

                products.push({

                    id: uid(),

                    category: row.category,

                    company: row.company,

                    name: row.name,

                    unit: row.unit,

                    createdAt: new Date().toISOString()

                });

                added++;
            }

        } catch (error) {

            console.error("Product Import Row Error:", error);

            errors++;
        }

    });


    // SAVE EXISTING PRODUCT DATABASE

    saveProducts();


    // REFRESH EXISTING PRODUCT SYSTEM

    resetProductForm();

    renderProductTable();

    updateProductDashboard();

    refreshProductDropdowns();

    renderStockData();


    // SHOW IMPORT REPORT

    const report = $("excelImportReport");

    if (report) {

        report.style.display = "block";

        report.innerHTML = `
            <div class="excel-report">

                <h4>Excel Import Completed</h4>

                <div>New Products Added: <strong>${added}</strong></div>

                <div>Products Updated: <strong>${updated}</strong></div>

                <div>Products Skipped: <strong>${skipped}</strong></div>

                <div>Errors: <strong>${errors}</strong></div>

                <strong>Product Import Finished Successfully.</strong>

            </div>
        `;
    }


    productExcelReady = false;

    productExcelRows = [];

    const fileInput = $("productExcelFile");

    if (fileInput) {
        fileInput.value = "";
    }

    setText("excelFileName", "Import completed.");

    const preview = $("excelImportPreview");

    if (preview) {
        preview.style.display = "none";
    }

    alert(
        "Product Import Completed!\n\n" +
        "Added: " + added + "\n" +
        "Updated: " + updated + "\n" +
        "Skipped: " + skipped + "\n" +
        "Errors: " + errors
    );

}


/* ---------- CANCEL EXCEL IMPORT ---------- */

function cancelProductExcel() {

    if (!confirm("Cancel Excel Import?")) return;

    productExcelRows = [];

    productExcelReady = false;

    const fileInput = $("productExcelFile");

    if (fileInput) {
        fileInput.value = "";
    }

    setText("excelFileName", "");

    const preview = $("excelImportPreview");

    if (preview) {
        preview.style.display = "none";
    }

    const report = $("excelImportReport");

    if (report) {
        report.style.display = "none";
        report.innerHTML = "";
    }

}


/* =========================================================
   5. STOCK PERIOD
========================================================= */

function getStockPeriod() {
    return {
        year: Number($("masterYear")?.value || selectedStockYear),
        month: getMonthName($("masterMonth")?.value || selectedStockMonth)
    };
}

function applyMasterPeriod() {
    selectedStockYear = Number($("masterYear")?.value || 2026);
    selectedStockMonth = getMonthName(
        $("masterMonth")?.value || "November"
    );

    setText(
        "activePeriodDisplay",
        `${selectedStockMonth} ${selectedStockYear}`
    );

    document.querySelectorAll(".period-text").forEach(element => {
        element.textContent =
            `${selectedStockMonth} ${selectedStockYear}`;
    });

    const purchaseDate = $("purDate");

    if (purchaseDate) {
        const month = String(
            monthNumber(selectedStockMonth)
        ).padStart(2, "0");

        purchaseDate.value =
            `${selectedStockYear}-${month}-01`;
    }

    refreshProductDropdowns();
    renderStockData();
}

function getStockRecords(list, year, month) {
    return list.filter(item => {
        if (item.date) {
            return dateBelongsToPeriod(item.date, year, month);
        }

        return (
            Number(item.year) === Number(year) &&
            getMonthName(item.month) === getMonthName(month)
        );
    });
}


/* =========================================================
   6. OPENING STOCK
========================================================= */

function saveOpeningStock() {
    const productId = $("opProductSelect")?.value;
    const qtyInput = $("opQty")?.value;

    const qty = number(qtyInput);

    if (!productId) return alert("Please select a product.");
    if (qtyInput === "" || qty < 0) {
        return alert("Please enter a valid quantity.");
    }

    const period = getStockPeriod();

    const existing = openingStockList.find(item =>
        item.productId === productId &&
        Number(item.year) === period.year &&
        getMonthName(item.month) === period.month
    );

    if (existing) {
        existing.qty = qty;
    } else {
        openingStockList.push({
            id: uid(),
            productId,
            qty,
            year: period.year,
            month: period.month,
            date: `${period.year}-${String(
                monthNumber(period.month)
            ).padStart(2, "0")}-01`
        });
    }

    saveOpeningStockData();
    setValue("opQty", "");
    renderStockData();

    alert("Opening stock saved successfully.");
}

function deleteOpeningStock(id) {
    if (!confirm("Delete this opening stock record?")) return;

    openingStockList = openingStockList.filter(
        item => item.id !== id
    );

    saveOpeningStockData();
    renderStockData();
}


/* =========================================================
   7. PURCHASE STOCK
========================================================= */

function savePurchaseStock() {
    const date = $("purDate")?.value;
    const productId = $("purProductSelect")?.value;

    const rateInput = $("purRate")?.value;
    const qtyInput = $("purQty")?.value;

    const rate = number(rateInput);
    const qty = number(qtyInput);

    if (!date) return alert("Please select purchase date.");
    if (!productId) return alert("Please select a product.");

    if (rateInput === "" || qtyInput === "" || rate < 0 || qty <= 0) {
        return alert("Enter a valid purchase rate and quantity.");
    }

    const period = getStockPeriod();

    if (!dateBelongsToPeriod(date, period.year, period.month)) {
        return alert("Purchase date must be inside the selected month.");
    }

    purchaseStockList.push({
        id: uid(),
        date,
        productId,
        rate,
        qty,
        total: rate * qty,
        year: period.year,
        month: period.month
    });

    savePurchaseStockData();

    setValue("purRate", "");
    setValue("purQty", "");

    renderStockData();

    alert("Purchase stock saved successfully.");
}

function deletePurchaseStock(id) {
    if (!confirm("Delete this purchase record?")) return;

    purchaseStockList = purchaseStockList.filter(
        item => item.id !== id
    );

    savePurchaseStockData();
    renderStockData();
}


/* =========================================================
   8. CLOSING STOCK
========================================================= */

function saveClosingStock() {
    const productId = $("clsProductSelect")?.value;
    const qtyInput = $("clsQty")?.value;
    const qty = number(qtyInput);

    if (!productId) return alert("Please select a product.");

    if (qtyInput === "" || qty < 0) {
        return alert("Please enter a valid quantity.");
    }

    const period = getStockPeriod();

    const existing = closingStockList.find(item =>
        item.productId === productId &&
        Number(item.year) === period.year &&
        getMonthName(item.month) === period.month
    );

    if (existing) {
        existing.qty = qty;
    } else {
        closingStockList.push({
            id: uid(),
            productId,
            qty,
            year: period.year,
            month: period.month,
            date: `${period.year}-${String(
                monthNumber(period.month)
            ).padStart(2, "0")}-01`
        });
    }

    saveClosingStockData();
    setValue("clsQty", "");
    renderStockData();

    alert("Closing stock saved successfully.");
}

function deleteClosingStock(id) {
    if (!confirm("Delete this closing stock record?")) return;

    closingStockList = closingStockList.filter(
        item => item.id !== id
    );

    saveClosingStockData();
    renderStockData();
}


/* =========================================================
   9. STOCK CALCULATIONS AND REPORTS
========================================================= */

function getProductStockSummary(productId, year, month) {
    const opening = openingStockList.find(item =>
        item.productId === productId &&
        Number(item.year) === Number(year) &&
        getMonthName(item.month) === getMonthName(month)
    );

    const closing = closingStockList.find(item =>
        item.productId === productId &&
        Number(item.year) === Number(year) &&
        getMonthName(item.month) === getMonthName(month)
    );

    const purchases = getStockRecords(
        purchaseStockList,
        year,
        month
    ).filter(item => item.productId === productId);

    const purchaseQty = purchases.reduce(
        (sum, item) => sum + number(item.qty),
        0
    );

    const openingQty = number(opening?.qty);
    const closingQty = number(closing?.qty);

    const available = openingQty + purchaseQty;
    const outOfStock = Math.max(0, available - closingQty);

    return {
        opening: openingQty,
        purchase: purchaseQty,
        closing: closingQty,
        outOfStock
    };
}

function renderOpeningTable() {
    const tbody = $("openingTableBody");
    if (!tbody) return;

    const period = getStockPeriod();

    const records = openingStockList.filter(item =>
        Number(item.year) === period.year &&
        getMonthName(item.month) === period.month
    );

    tbody.innerHTML = records.length
        ? records.map(item => `
            <tr>
                <td>${escapeHTML(getProductName(item.productId))}</td>
                <td>
                    ${number(item.qty).toLocaleString("en-IN")}
                    ${escapeHTML(getProductUnit(item.productId))}
                </td>
                <td>
                    <button class="action-btn btn-delete"
                        onclick="deleteOpeningStock('${item.id}')">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="3" class="empty">No opening stock records.</td></tr>`;
}

function renderPurchaseStockTable() {
    const tbody = $("purchaseTableBody");
    if (!tbody) return;

    const period = getStockPeriod();

    const records = getStockRecords(
        purchaseStockList,
        period.year,
        period.month
    ).sort((a, b) => a.date.localeCompare(b.date));

    tbody.innerHTML = records.length
        ? records.map(item => `
            <tr>
                <td>${escapeHTML(item.date)}</td>
                <td>${escapeHTML(getProductName(item.productId))}</td>
                <td>${money(item.rate)}</td>
                <td>${number(item.qty).toLocaleString("en-IN")}</td>
                <td>${money(item.rate * item.qty)}</td>
                <td>
                    <button class="action-btn btn-delete"
                        onclick="deletePurchaseStock('${item.id}')">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="6" class="empty">No purchase records.</td></tr>`;
}

function renderClosingTable() {
    const tbody = $("closingTableBody");
    if (!tbody) return;

    const period = getStockPeriod();

    const records = closingStockList.filter(item =>
        Number(item.year) === period.year &&
        getMonthName(item.month) === period.month
    );

    tbody.innerHTML = records.length
        ? records.map(item => `
            <tr>
                <td>${escapeHTML(getProductName(item.productId))}</td>
                <td>
                    ${number(item.qty).toLocaleString("en-IN")}
                    ${escapeHTML(getProductUnit(item.productId))}
                </td>
                <td>
                    <button class="action-btn btn-delete"
                        onclick="deleteClosingStock('${item.id}')">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="3" class="empty">No closing stock records.</td></tr>`;
}

function renderStockDashboard() {
    const tbody = $("stockDashboardTableBody");
    if (!tbody) return;

    const period = getStockPeriod();

    tbody.innerHTML = products.length
        ? products.map(product => {
            const stock = getProductStockSummary(
                product.id,
                period.year,
                period.month
            );

            return `
                <tr>
                    <td>${escapeHTML(product.name)}</td>
                    <td>${stock.opening}</td>
                    <td>${stock.purchase}</td>
                    <td>${stock.closing}</td>
                    <td>${stock.outOfStock}</td>
                </tr>
            `;
        }).join("")
        : `<tr><td colspan="5" class="empty">Add products to view stock.</td></tr>`;
}

function renderOutOfStockReport() {
    const tbody = $("outOfStockTableBody");
    if (!tbody) return;

    const period = getStockPeriod();

    const rows = products.map(product => {
        const stock = getProductStockSummary(
            product.id,
            period.year,
            period.month
        );

        return { product, stock };
    }).filter(item => item.stock.outOfStock > 0);

    tbody.innerHTML = rows.length
        ? rows.map(item => `
            <tr>
                <td>${escapeHTML(item.product.name)}</td>
                <td>${item.stock.opening}</td>
                <td>${item.stock.purchase}</td>
                <td>${item.stock.closing}</td>
                <td><strong>${item.stock.outOfStock}</strong></td>
            </tr>
        `).join("")
        : `<tr><td colspan="5" class="empty">No out of stock products.</td></tr>`;
}

function renderStockData() {
    refreshProductDropdowns();

    renderOpeningTable();
    renderPurchaseStockTable();
    renderClosingTable();
    renderStockDashboard();
    renderOutOfStockReport();
}


/* =========================================================
   PREMIUM STOCK EXCEL EXPORT SYSTEM
   Uses Existing Stock Arrays
========================================================= */

function openStockExportCenter() {

    if (typeof XLSX === "undefined") {
        alert("Excel library is not loaded.");
        return;
    }

    const modal = document.getElementById("stockExportModal");

    if (!modal) return;

    const yearSelect = document.getElementById("stockExportYear");
    const monthSelect = document.getElementById("stockExportMonth");

    const currentYear = Number(selectedStockYear || 2026);
    const currentMonth = getMonthName(selectedStockMonth || "November");

    const years = new Set([currentYear]);

    [
        ...(openingStockList || []),
        ...(purchaseStockList || []),
        ...(closingStockList || [])
    ].forEach(item => {
        if (Number(item.year)) years.add(Number(item.year));
    });

    yearSelect.innerHTML = [...years]
        .sort((a,b) => b-a)
        .map(year => `<option value="${year}">${year}</option>`)
        .join("");

    yearSelect.value = currentYear;
    monthSelect.value = currentMonth;

    document.getElementById("stockExportMode").value = "month";

    updateStockExportPreview();

    modal.style.display = "flex";
}

function closeStockExportCenter() {
    document.getElementById("stockExportModal").style.display = "none";
}

function updateStockExportPreview() {

    const mode = document.getElementById("stockExportMode").value;
    const year = document.getElementById("stockExportYear").value;
    const month = document.getElementById("stockExportMonth").value;

    const monthGroup = document.getElementById("stockExportMonthGroup");

    monthGroup.style.display = mode === "month" ? "" : "none";

    let label = "All Available Records";

    if (mode === "month") label = `${month} ${year}`;
    if (mode === "year") label = `Full Year ${year}`;

    document.getElementById("stockExportPeriodText").textContent = label;
}

["stockExportMode","stockExportYear","stockExportMonth"].forEach(id => {
    document.getElementById(id)?.addEventListener("change", updateStockExportPreview);
});


function getStockExportRecords(list, mode, year, month) {

    return (list || []).filter(item => {

        if (mode === "all") return true;

        if (mode === "year") {
            return Number(item.year) === Number(year);
        }

        return (
            Number(item.year) === Number(year) &&
            getMonthName(item.month) === getMonthName(month)
        );
    });
}


function exportStockExcel() {

    if (typeof XLSX === "undefined") {
        alert("Excel library is not loaded.");
        return;
    }

    const mode = document.getElementById("stockExportMode").value;
    const year = Number(document.getElementById("stockExportYear").value);
    const month = document.getElementById("stockExportMonth").value;

    const openings = getStockExportRecords(
        openingStockList, mode, year, month
    );

    const purchases = getStockExportRecords(
        purchaseStockList, mode, year, month
    );

    const closings = getStockExportRecords(
        closingStockList, mode, year, month
    );

    const reportProducts = products || [];

    const workbook = XLSX.utils.book_new();

    function addSheet(name, rows, widths) {

        const sheet = XLSX.utils.aoa_to_sheet(rows);

        sheet["!cols"] = widths.map(width => ({ wch: width }));

        if (sheet["!ref"]) {
            const range = XLSX.utils.decode_range(sheet["!ref"]);

            for (let col = range.s.c; col <= range.e.c; col++) {
                const cell = XLSX.utils.encode_cell({r:0,c:col});

                if (sheet[cell]) {
                    sheet[cell].s = {
                        font: { bold: true, color: { rgb: "FFFFFF" } },
                        fill: { fgColor: { rgb: "174F64" } },
                        alignment: { horizontal: "center" }
                    };
                }
            }

            sheet["!autofilter"] = { ref: sheet["!ref"] };
        }

        XLSX.utils.book_append_sheet(workbook, sheet, name);
    }

    // STOCK SUMMARY

    const summaryRows = [[
        "Product Name",
        "Unit",
        "Opening Stock",
        "Purchase Stock",
        "Closing Stock",
        "Out of Stock"
    ]];

    const outRows = [[
        "Product Name",
        "Opening",
        "Purchase",
        "Closing",
        "Out of Stock"
    ]];

    reportProducts.forEach(product => {

        let stock;

        if (mode === "month") {

            stock = getProductStockSummary(
                product.id, year, month
            );

        } else if (mode === "year") {

            // Yearly report: opening of first recorded month
            // and closing of last recorded month must be
            // determined from historical records.

            const yearOpenings = openings
                .filter(x => x.productId === product.id)
                .sort((a,b) => String(a.month).localeCompare(String(b.month)));

            const yearClosings = closings
                .filter(x => x.productId === product.id)
                .sort((a,b) => String(a.month).localeCompare(String(b.month)));

            const purchaseQty = purchases
                .filter(x => x.productId === product.id)
                .reduce((sum,x) => sum + number(x.qty),0);

            const openingQty = number(yearOpenings[0]?.qty);
            const closingQty = number(yearClosings[yearClosings.length-1]?.qty);

            stock = {
                opening: openingQty,
                purchase: purchaseQty,
                closing: closingQty,
                outOfStock: Math.max(0, openingQty + purchaseQty - closingQty)
            };

        } else {

            stock = {
                opening: 0,
                purchase: purchases
                    .filter(x => x.productId === product.id)
                    .reduce((sum,x) => sum + number(x.qty),0),
                closing: 0,
                outOfStock: 0
            };
        }

        summaryRows.push([
            product.name,
            getProductUnit(product.id),
            stock.opening,
            stock.purchase,
            stock.closing,
            stock.outOfStock
        ]);

        if (stock.outOfStock > 0) {
            outRows.push([
                product.name,
                stock.opening,
                stock.purchase,
                stock.closing,
                stock.outOfStock
            ]);
        }
    });

    // OPENING STOCK

    const openingRows = [[
        "Date","Product","Quantity","Unit","Year","Month"
    ]];

    openings.forEach(item => {
        openingRows.push([
            item.date || "",
            getProductName(item.productId),
            number(item.qty),
            getProductUnit(item.productId),
            item.year,
            item.month
        ]);
    });

    // PURCHASE DETAILS

    const purchaseRows = [[
        "Purchase Date",
        "Product",
        "Purchase Rate",
        "Quantity",
        "Unit",
        "Total Amount",
        "Year",
        "Month"
    ]];

    purchases.sort((a,b) => String(a.date).localeCompare(String(b.date)));

    purchases.forEach(item => {
        purchaseRows.push([
            item.date,
            getProductName(item.productId),
            number(item.rate),
            number(item.qty),
            getProductUnit(item.productId),
            number(item.total ?? item.rate * item.qty),
            item.year,
            item.month
        ]);
    });

    // CLOSING STOCK

    const closingRows = [[
        "Date","Product","Quantity","Unit","Year","Month"
    ]];

    closings.forEach(item => {
        closingRows.push([
            item.date || "",
            getProductName(item.productId),
            number(item.qty),
            getProductUnit(item.productId),
            item.year,
            item.month
        ]);
    });

    addSheet("Stock Summary", summaryRows, [25,14,18,18,18,18]);
    addSheet("Opening Stock", openingRows, [16,25,16,14,12,16]);
    addSheet("Purchase Details", purchaseRows, [16,25,16,16,14,18,12,16]);
    addSheet("Closing Stock", closingRows, [16,25,16,14,12,16]);
    addSheet("Out of Stock", outRows, [25,18,18,18,18]);

    const reportName = mode === "month"
        ? `${month}_${year}`
        : mode === "year"
            ? `Year_${year}`
            : "All_Records";

    const fileName = `Stock_Report_${reportName}.xlsx`;

    XLSX.writeFile(workbook, fileName);

    closeStockExportCenter();

    alert(
        "Stock Excel Report downloaded successfully!\n\n" +
        "Products: " + reportProducts.length +
        "\nPurchases: " + purchases.length
    );
}

/* =========================================================
   10. MONEY PERIOD
========================================================= */

function getMoneyPeriod() {
    return {
        year: Number($("moneyYear")?.value || selectedMoneyYear),
        month: getMonthName(
            $("moneyMonth")?.value ?? selectedMoneyMonth
        )
    };
}

function applyMoneyPeriod() {
    selectedMoneyYear = Number($("moneyYear")?.value || 2026);
    selectedMoneyMonth = getMonthName(
        $("moneyMonth")?.value ?? "November"
    );

    setText(
        "moneyActivePeriodDisplay",
        `${selectedMoneyMonth} ${selectedMoneyYear}`
    );

    renderMoneyData();
}


function moneyRecordBelongsToPeriod(item, year, month) {

    const key = getPeriodKey(year, month);

    if (item.period) {
        return item.period === key;
    }

    if (item.year != null && item.month != null) {
        return (
            Number(item.year) === Number(year) &&
            getMonthName(item.month) === getMonthName(month)
        );
    }

    return dateBelongsToPeriod(item.date, year, month);
}

function getMonthlyExpenses(year, month) {
    return expenseList.filter(item =>
        moneyRecordBelongsToPeriod(item, year, month)
    );
}

function getMonthlySales(year, month) {
    return salesList.filter(item =>
        moneyRecordBelongsToPeriod(item, year, month)
    );
}

function getMonthlyPurchaseValues(year, month) {
    return purchaseValueList.filter(item =>
        moneyRecordBelongsToPeriod(item, year, month)
    );
}


function getMoneyMonthStart() {
    const p = getMoneyPeriod();
    const month = monthNumber(p.month);

    return `${p.year}-${String(month).padStart(2, "0")}-01`;
}

function getMoneyMonthEnd() {
    const p = getMoneyPeriod();
    const month = monthNumber(p.month);

    const last = new Date(
        p.year,
        month,
        0
    ).getDate();

    return `${p.year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
}

function getDefaultMoneyDate() {
    const today = todayString();
    const start = getMoneyMonthStart();
    const end = getMoneyMonthEnd();

    return today >= start && today <= end
        ? today
        : start;
}

function getCurrentMoneyPeriodKey() {
    const p = getMoneyPeriod();
    return getPeriodKey(p.year, p.month);
}


/* =========================================================
   11. EXPENSE MANAGEMENT
   DYNAMIC ADD / SAVE / UPDATE / DELETE
   MONTH-WISE DATA STORAGE
========================================================= */

let expenseRowCounter = 0;


/* =========================================================
   11.1 ADD EXPENSE ROW
========================================================= */

function addExpenseRow() {

    const tbody = $("expenseDailyList");

    if (!tbody) return;

    const rowId = "expense_new_" + (++expenseRowCounter);

    const tr = document.createElement("tr");

    tr.className = "expense-row";

    tr.dataset.rowId = rowId;

    tr.innerHTML = `
        <td class="expense-serial"></td>

        <td>
            <input
                type="date"
                id="expenseDate_${rowId}"
            >
        </td>

        <td>
            <input
                type="number"
                id="expenseAmount_${rowId}"
                placeholder="Enter amount"
                min="0"
                step="0.01"
            >
        </td>

        <td>
            <button
                type="button"
                onclick="saveExpenseDay('${rowId}')"
            >
                Save
            </button>

            <button
                type="button"
                onclick="deleteExpenseDay('${rowId}')"
            >
                Delete
            </button>
        </td>
    `;

    tbody.appendChild(tr);

    const dateInput = $(`expenseDate_${rowId}`);

    if (dateInput) {
        dateInput.value = getDefaultMoneyDate();
    }

    updateExpenseSerial();
}


/* =========================================================
   11.2 SAVE / UPDATE EXPENSE
========================================================= */

function saveExpenseDay(rowId) {

    const date =
        $(`expenseDate_${rowId}`)?.value || "";

    const amountInput =
        $(`expenseAmount_${rowId}`)?.value ?? "";

    const amount = number(amountInput);

    if (!date) {
        return alert("Please select the expense date.");
    }

    if (
        amountInput.trim() === "" ||
        !Number.isFinite(amount) ||
        amount < 0
    ) {
        return alert("Please enter a valid expense amount.");
    }

    const period = getMoneyPeriod();

    if (!dateBelongsToPeriod(date, period.year, period.month)) {
        return alert("Expense date must be inside the selected month.");
    }

    const periodKey = getPeriodKey(
        period.year,
        period.month
    );

    const row = document.querySelector(
        `.expense-row[data-row-id="${rowId}"]`
    );

    const recordId =
        row?.dataset.recordId || rowId;

    const existing = expenseList.find(
        item => item.id === recordId
    );

    const record = {

        id: existing?.id || uid(),

        date: date,

        amount: amount,

        year: period.year,

        month: period.month,

        period: periodKey
    };

    if (existing) {

        Object.assign(existing, record);

    } else {

        expenseList.push(record);

    }

    saveExpenses();

    renderExpenseSection();

    renderMoneyDashboard();

    alert("Expense saved successfully.");
}


/* =========================================================
   11.3 DELETE EXPENSE
========================================================= */

function deleteExpenseDay(rowId) {

    const row = document.querySelector(
        `.expense-row[data-row-id="${rowId}"]`
    );

    const recordId =
        row?.dataset.recordId || rowId;

    const existing = expenseList.find(
        item => item.id === recordId
    );

    if (existing) {

        if (!confirm("Delete this expense record?")) {
            return;
        }

        expenseList = expenseList.filter(
            item => item.id !== recordId
        );

        saveExpenses();

    }

    if (row && !existing) {
        row.remove();
    }

    renderExpenseSection();

    renderMoneyDashboard();

    updateExpenseSerial();
}


/* =========================================================
   11.4 UPDATE EXPENSE SERIAL
========================================================= */

function updateExpenseSerial() {

    const rows = document.querySelectorAll(
        "#expenseDailyList tr"
    );

    rows.forEach((row, index) => {

        const cell = row.querySelector(".expense-serial");

        if (cell) {
            cell.textContent = index + 1;
        }

    });
}


/* =========================================================
   11.5 RENDER MONTHLY EXPENSE
========================================================= */

function renderExpenseSection() {

    const tbody = $("expenseDailyList");

    if (!tbody) return;

    const period = getMoneyPeriod();

    const records = getMonthlyExpenses(
        period.year,
        period.month
    );

    const total = records.reduce(
        (sum, item) => {
            return sum + number(item.amount);
        },
        0
    );

    setText("totalExpenseValue", money(total));

    tbody.innerHTML = "";

    records.forEach(record => {

        if (!record.id) {
            record.id = uid();
        }

        const tr = document.createElement("tr");

        tr.className = "expense-row";

        tr.dataset.rowId = record.id;

        tr.dataset.recordId = record.id;

        tr.innerHTML = `
            <td class="expense-serial"></td>

            <td>
                <input
                    type="date"
                    id="expenseDate_${record.id}"
                    value="${escapeHTML(record.date || "")}"
                >
            </td>

            <td>
                <input
                    type="number"
                    id="expenseAmount_${record.id}"
                    value="${number(record.amount)}"
                    min="0"
                    step="0.01"
                >
            </td>

            <td>
                <button
                    type="button"
                    onclick="saveExpenseDay('${record.id}')"
                >
                    Update
                </button>

                <button
                    type="button"
                    onclick="deleteExpenseDay('${record.id}')"
                >
                    Delete
                </button>
            </td>
        `;

        tbody.appendChild(tr);

    });

    saveExpenses();

    updateExpenseSerial();
}

/* =========================================================
   12. SALES MANAGEMENT
   DYNAMIC ADD / SAVE / UPDATE / DELETE
   MONTH-WISE DATA STORAGE
========================================================= */

let salesRowCounter = 0;


/* =========================================================
   12.1 ADD SALES ROW
========================================================= */

function addSalesRow() {

    const tbody = $("salesDailyList");

    if (!tbody) return;

    const rowId = "sales_new_" + (++salesRowCounter);

    const tr = document.createElement("tr");

    tr.className = "sales-row";

    tr.dataset.rowId = rowId;

    tr.innerHTML = `
        <td class="sales-serial"></td>

        <td>
            <input
                type="date"
                id="salesDate_${rowId}"
            >
        </td>

        <td>
            <input
                type="number"
                id="salesWholesale_${rowId}"
                placeholder="Wholesale"
                min="0"
                step="0.01"
                oninput="updateSalesRowTotal('${rowId}')"
            >
        </td>

        <td>
            <input
                type="number"
                id="salesRetail_${rowId}"
                placeholder="Retail"
                min="0"
                step="0.01"
                oninput="updateSalesRowTotal('${rowId}')"
            >
        </td>

        <td id="salesTotal_${rowId}">0</td>

        <td>
            <button
                type="button"
                onclick="saveSalesDay('${rowId}')"
            >
                Save
            </button>

            <button
                type="button"
                onclick="deleteSalesDay('${rowId}')"
            >
                Delete
            </button>
        </td>
    `;

    tbody.appendChild(tr);

    const dateInput = $(`salesDate_${rowId}`);

    if (dateInput) {
        dateInput.value = getDefaultMoneyDate();
    }

    updateSalesSerial();
}


/* =========================================================
   12.2 SAVE / UPDATE SALES
========================================================= */

function saveSalesDay(rowId) {

    const date =
        $(`salesDate_${rowId}`)?.value || "";

    const wholesaleInput =
        $(`salesWholesale_${rowId}`)?.value ?? "";

    const retailInput =
        $(`salesRetail_${rowId}`)?.value ?? "";

    const wholesale = number(wholesaleInput);

    const retail = number(retailInput);

    if (!date) {
        return alert("Please select the sales date.");
    }

    if (
        wholesaleInput.trim() === "" &&
        retailInput.trim() === ""
    ) {
        return alert("Please enter wholesale or retail sales.");
    }

    if (
        !Number.isFinite(wholesale) ||
        !Number.isFinite(retail) ||
        wholesale < 0 ||
        retail < 0
    ) {
        return alert("Sales amount cannot be negative.");
    }

    const period = getMoneyPeriod();

    if (!dateBelongsToPeriod(date, period.year, period.month)) {
        return alert("Sales date must be inside the selected month.");
    }

    const periodKey = getPeriodKey(
        period.year,
        period.month
    );

    const row = document.querySelector(
        `.sales-row[data-row-id="${rowId}"]`
    );

    const recordId = row?.dataset.recordId || rowId;

    const existing = salesList.find(
        item => item.id === recordId
    );

    const record = {

        id: existing?.id || uid(),

        date: date,

        wholesale: wholesale,

        retail: retail,

        total: wholesale + retail,

        year: period.year,

        month: period.month,

        period: periodKey
    };

    if (existing) {

        Object.assign(existing, record);

    } else {

        salesList.push(record);

    }

    saveSales();

    renderSalesSection();

    renderMoneyDashboard();

    alert("Sales saved successfully.");
}


/* =========================================================
   12.3 DELETE SALES
========================================================= */

function deleteSalesDay(rowId) {

    const row = document.querySelector(
        `.sales-row[data-row-id="${rowId}"]`
    );

    const recordId =
        row?.dataset.recordId || rowId;

    const existing = salesList.find(
        item => item.id === recordId
    );

    if (existing) {

        if (!confirm("Delete this sales record?")) {
            return;
        }

        salesList = salesList.filter(
            item => item.id !== recordId
        );

        saveSales();
    }

    if (row && !existing) {
        row.remove();
    }

    renderSalesSection();

    renderMoneyDashboard();

    updateSalesSerial();
}


/* =========================================================
   12.4 UPDATE SALES ROW TOTAL
========================================================= */

function updateSalesRowTotal(rowId) {

    const wholesale = number(
        $(`salesWholesale_${rowId}`)?.value
    );

    const retail = number(
        $(`salesRetail_${rowId}`)?.value
    );

    setText(
        `salesTotal_${rowId}`,
        money(wholesale + retail)
    );
}


/* =========================================================
   12.5 UPDATE SALES SERIAL
========================================================= */

function updateSalesSerial() {

    const rows = document.querySelectorAll(
        "#salesDailyList tr"
    );

    rows.forEach((row, index) => {

        const cell = row.querySelector(".sales-serial");

        if (cell) {
            cell.textContent = index + 1;
        }

    });
}


/* =========================================================
   12.6 RENDER MONTHLY SALES
========================================================= */

function renderSalesSection() {

    const tbody = $("salesDailyList");

    if (!tbody) return;

    const period = getMoneyPeriod();

    const records = getMonthlySales(
        period.year,
        period.month
    );

    const total = records.reduce(
        (sum, item) => {
            return sum + number(
                item.total ??
                (number(item.wholesale) + number(item.retail))
            );
        },
        0
    );

    setText("totalSalesValue", money(total));

    tbody.innerHTML = "";

    records.forEach(record => {

        if (!record.id) {
            record.id = uid();
        }

        const tr = document.createElement("tr");

        tr.className = "sales-row";

        tr.dataset.rowId = record.id;

        tr.dataset.recordId = record.id;

        tr.innerHTML = `
            <td class="sales-serial"></td>

            <td>
                <input
                    type="date"
                    id="salesDate_${record.id}"
                    value="${escapeHTML(record.date || "")}"
                >
            </td>

            <td>
                <input
                    type="number"
                    id="salesWholesale_${record.id}"
                    value="${number(record.wholesale)}"
                    min="0"
                    step="0.01"
                    oninput="updateSalesRowTotal('${record.id}')"
                >
            </td>

            <td>
                <input
                    type="number"
                    id="salesRetail_${record.id}"
                    value="${number(record.retail)}"
                    min="0"
                    step="0.01"
                    oninput="updateSalesRowTotal('${record.id}')"
                >
            </td>

            <td id="salesTotal_${record.id}">
                ${money(
                    number(record.wholesale) +
                    number(record.retail)
                )}
            </td>

            <td>
                <button
                    type="button"
                    onclick="saveSalesDay('${record.id}')"
                >
                    Update
                </button>

                <button
                    type="button"
                    onclick="deleteSalesDay('${record.id}')"
                >
                    Delete
                </button>
            </td>
        `;

        tbody.appendChild(tr);

    });

    saveSales();

    updateSalesSerial();
}



/* =========================================================
   OPENING VALUE MODULE - COMPLETE JAVASCRIPT
   MONTHLY SAVE + MONTHLY DISPLAY + PREMIUM STEP NAVIGATION
========================================================= */


/* =========================================================
   STORAGE
========================================================= */

const OPENING_STORAGE_KEY = "openingValueProducts";

let openingDraftProducts = [];
let savedOpeningProducts = [];

let currentOpeningStep = 1;
let maxOpeningStepReached = 1;

try {
    savedOpeningProducts = JSON.parse(
        localStorage.getItem(OPENING_STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(savedOpeningProducts)) {
        savedOpeningProducts = [];
    }
} catch (error) {
    savedOpeningProducts = [];
}


/* =========================================================
   PART 01 : BASIC FUNCTIONS
========================================================= */

function money(value) {
    return "₹" + (Number(value) || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function numberValue(value) {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
}

function makeOpeningId() {
    return "op_" + Date.now() + "_" +
        Math.random().toString(36).slice(2, 8);
}

function saveOpeningStorage() {
    localStorage.setItem(
        OPENING_STORAGE_KEY,
        JSON.stringify(savedOpeningProducts)
    );
}


/* =========================================================
   PART 02 : MONTH PERIOD FUNCTIONS
========================================================= */

function getOpeningCurrentPeriod() {

    const p = getMoneyPeriod();

    return {
        year: Number(p.year),
        month: getMonthName(p.month),
        period: getPeriodKey(p.year, p.month)
    };
}


/* IDENTIFY SAVED MONTH */

function openingRecordBelongsToPeriod(record, year, month) {

    const key = getPeriodKey(year, month);

    if (record.period) {
        return record.period === key;
    }

    if (record.year != null && record.month != null) {
        return (
            Number(record.year) === Number(year) &&
            getMonthName(record.month) === getMonthName(month)
        );
    }

    if (record.savedAt) {

        const date = new Date(record.savedAt);

        if (!isNaN(date.getTime())) {
            return (
                date.getFullYear() === Number(year) &&
                date.getMonth() === monthNumber(month) - 1
            );
        }
    }

    const current = getOpeningCurrentPeriod();

    return current.period === key;
}


/* GET SELECTED MONTH RECORDS */

function getOpeningPeriodRecords(year, month) {

    return savedOpeningProducts.filter(record =>
        openingRecordBelongsToPeriod(record, year, month)
    );
}


/* MONTHLY OPENING VALUE */

function getMonthlyOpeningValue(year, month) {

    return getOpeningPeriodRecords(year, month).reduce(
        (sum, product) =>
            sum + numberValue(product.totalOpeningValue),
        0
    );
}
/* =========================================================
   PRODUCT MODULE CONNECTION
   AUTO PRODUCT NAME SUGGESTION
========================================================= */

function getOpeningProductList() {

    if (
        typeof products !== "undefined" &&
        Array.isArray(products)
    ) {
        return products;
    }

    return [];
}


function refreshOpeningProductSuggestions() {

    let datalist = document.getElementById(
        "openingProductSuggestions"
    );

    if (!datalist) {

        datalist = document.createElement("datalist");

        datalist.id = "openingProductSuggestions";

        document.body.appendChild(datalist);
    }

    datalist.innerHTML = "";

    getOpeningProductList().forEach(product => {

        const option = document.createElement("option");

        option.value = product.name;

        option.label =
            `${product.company || ""} | Unit: ${product.unit || ""}`;

        datalist.appendChild(option);

    });
}
/* =========================================================
   PART 03 : STEP 1 - ADD PRODUCT
   PRODUCT MODULE AUTOSUGGESTION
========================================================= */

function addOpeningProductRow(product = null) {

    const body = document.getElementById(
        "openingProductInputContainer"
    );

    if (!body) return;

    // REFRESH PRODUCT SUGGESTIONS

    refreshOpeningProductSuggestions();

    const tr = document.createElement("tr");

    tr.className = "opening-product-input-row";

    tr.innerHTML = `
        <td>
            <input
                class="product-input opening-product-name"
                type="text"
                list="openingProductSuggestions"
                placeholder="Search Product Name"
                autocomplete="off">
        </td>

        <td>
            <input
                class="opening-stock-qty"
                type="number"
                min="0"
                step="any"
                placeholder="Opening Qty">
        </td>

        <td>
            <input
                class="opening-bill-qty"
                type="number"
                min="0"
                step="any"
                placeholder="Bill Qty">
        </td>

        <td>
            <input
                class="opening-bill-rate"
                type="number"
                min="0"
                step="any"
                placeholder="Bill Rate">
        </td>

        <td>
            <button
                type="button"
                class="btn btn-danger"
                onclick="removeOpeningProductRow(this)">
                Remove
            </button>
        </td>
    `;

    if (product) {

        tr.querySelector(".opening-product-name").value =
            product.name || "";

        tr.querySelector(".opening-stock-qty").value =
            product.openingQty ?? "";

        tr.querySelector(".opening-bill-qty").value =
            product.bills?.[0]?.qty ?? "";

        tr.querySelector(".opening-bill-rate").value =
            product.bills?.[0]?.rate ?? "";
    }

    body.appendChild(tr);
}
/* =========================================================
   PART 04 : READ STEP 1 PRODUCT DATA
========================================================= */

function readOpeningInputs() {

    const rows = [
        ...document.querySelectorAll(
            "#openingProductInputContainer tr"
        )
    ];

    const products = [];

    for (const row of rows) {

        const name = row.querySelector(
            ".opening-product-name"
        ).value.trim();

        const openingQtyRaw = row.querySelector(
            ".opening-stock-qty"
        ).value;

        const billQtyRaw = row.querySelector(
            ".opening-bill-qty"
        ).value;

        const billRateRaw = row.querySelector(
            ".opening-bill-rate"
        ).value;

        if (
            !name &&
            !openingQtyRaw &&
            !billQtyRaw &&
            !billRateRaw
        ) continue;

        if (!name) {
            alert("Please enter Product Name for every filled row.");
            return null;
        }

        const openingQty = numberValue(openingQtyRaw);
        const billQty = numberValue(billQtyRaw);
        const billRate = numberValue(billRateRaw);

        products.push({

            id: makeOpeningId(),

            name: name,

            openingQty: openingQty,

            bills: (billQty > 0 || billRate > 0)
                ? [{
                    id: makeOpeningId(),
                    qty: billQty,
                    rate: billRate
                }]
                : []
        });
    }

    if (!products.length) {
        alert("Please add at least one product.");
        return null;
    }

    const names = products.map(
        p => p.name.toLowerCase()
    );

    if (new Set(names).size !== names.length) {
        alert("Duplicate product names found. Please use a unique name for each row.");
        return null;
    }

    return products;
}


/* =========================================================
   PART 05 : OPENING STEP NAVIGATION
========================================================= */

function nextOpeningPage(step) {

    step = Number(step);

    if (step < 1 || step > 4) return;


    // STEP 1 VALIDATION

    if (step === 2) {

        const products = readOpeningInputs();

        if (!products) return;

        openingDraftProducts = products;
    }


    // OTHER STEPS REQUIRE STEP 1 DATA

    if (step === 3 || step === 4) {

        if (!openingDraftProducts.length) {

            alert("Please complete Step 1 first.");

            showOpeningStep(1);

            return;
        }
    }


    // RENDER SELECTED STEP

    if (step === 2) {
        renderPurchaseBills();
    }

    if (step === 3) {
        renderOpeningSummary();
    }

    if (step === 4) {
        renderOpeningFinalReview();
    }


    // UPDATE MAXIMUM COMPLETED STEP

    maxOpeningStepReached = Math.max(
        maxOpeningStepReached,
        step
    );

    showOpeningStep(step);
}


/* =========================================================
   PART 06 : SHOW ACTIVE STEP + UPDATE STEP CARDS
========================================================= */

function showOpeningStep(step) {

    step = Number(step);

    if (step < 1 || step > 4) return;


    // PREVENT UNCOMPLETED FUTURE STEP ACCESS

    if (step > maxOpeningStepReached) {
        return;
    }

    currentOpeningStep = step;


    // HIDE ALL OPENING PANELS

    document.querySelectorAll(
        "#openingStep1, #openingStep2, #openingStep3, #openingStep4"
    ).forEach(panel => {

        panel.classList.remove("active");

    });


    // SHOW SELECTED PANEL

    const activePanel = document.getElementById(
        "openingStep" + step
    );

    if (activePanel) {
        activePanel.classList.add("active");
    }


    // UPDATE STEP CARDS

    document.querySelectorAll("[data-step-tab]").forEach(tab => {

        const tabStep = Number(tab.dataset.stepTab);

        tab.classList.toggle(
            "active",
            tabStep === step
        );

        tab.classList.toggle(
            "completed",
            tabStep < maxOpeningStepReached
        );

        tab.setAttribute(
            "aria-current",
            tabStep === step ? "step" : "false"
        );

        tab.setAttribute(
            "aria-disabled",
            tabStep > maxOpeningStepReached ? "true" : "false"
        );

    });


    // REFRESH VISIBLE STEP

    if (step === 2) {
        renderPurchaseBills();
    }

    if (step === 3) {
        renderOpeningSummary();
    }

    if (step === 4) {
        renderOpeningFinalReview();
    }
}


/* =========================================================
   STEP CARDS - DISPLAY ONLY
   NAVIGATION THROUGH NEXT / BACK BUTTONS
========================================================= */

function disableOpeningStepCardClicks() {

    document.querySelectorAll("[data-step-tab]").forEach(tab => {

        tab.addEventListener("click", function(event) {

            event.preventDefault();
            event.stopImmediatePropagation();

        }, true);

        tab.setAttribute("role", "presentation");

        tab.setAttribute("tabindex", "-1");

    });
}


/* =========================================================
   PART 07 : OPENING VALUE CALCULATION
========================================================= */

function getProductBillTotals(product) {

    const bills = product.bills || [];

    const billQty = bills.reduce(
        (sum, bill) =>
            sum + numberValue(bill.qty),
        0
    );

    const billValue = bills.reduce(
        (sum, bill) =>
            sum +
            (
                numberValue(bill.qty) *
                numberValue(bill.rate)
            ),
        0
    );

    const averageRate = billQty > 0
        ? billValue / billQty
        : 0;

    const openingQty = numberValue(product.openingQty);

    const openingValue = openingQty * averageRate;

    return {

        billQty: billQty,

        billValue: billValue,

        averageRate: averageRate,

        totalQty: openingQty,

        openingValue: openingValue

    };
}


/* =========================================================
   PART 08 : STEP 2 - PURCHASE BILL SYSTEM
========================================================= */

function renderPurchaseBills() {

    const body = document.getElementById(
        "openingPurchaseBillBody"
    );

    if (!body) return;

    body.innerHTML = "";

    let allQty = 0;
    let allValue = 0;

    openingDraftProducts.forEach((product, productIndex) => {

        const totals = getProductBillTotals(product);

        allQty += totals.billQty;
        allValue += totals.billValue;

        const band = document.createElement("tr");

        band.className = "product-band";

        band.innerHTML = `
            <td colspan="4">
                ${escapeHtml(product.name)}
            </td>

            <td>
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick="addOpeningBill(${productIndex})">
                    + Add Bill
                </button>
            </td>
        `;

        body.appendChild(band);


        if (!product.bills.length) {

            const empty = document.createElement("tr");

            empty.innerHTML = `
                <td colspan="5" class="empty-state">
                    No bill added for this product yet.
                </td>
            `;

            body.appendChild(empty);
        }


        product.bills.forEach((bill, billIndex) => {

            const value =
                numberValue(bill.qty) *
                numberValue(bill.rate);

            const tr = document.createElement("tr");

            tr.innerHTML = `
                <td>
                    Bill ${billIndex + 1}

                    ${
                        billIndex > 0
                        ? `
                            <button
                                class="btn btn-danger"
                                type="button"
                                onclick="removeOpeningBill(${productIndex},${billIndex})">
                                ×
                            </button>
                        `
                        : ""
                    }
                </td>

                <td>
                    <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Bill Qty"
                        value="${bill.qty ?? ""}"
                        oninput="updateOpeningBill(${productIndex},${billIndex},'qty',this.value)">
                </td>

                <td>
                    <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Bill Rate"
                        value="${bill.rate ?? ""}"
                        oninput="updateOpeningBill(${productIndex},${billIndex},'rate',this.value)">
                </td>

                <td class="bill-value">
                    ${money(value)}
                </td>

                <td></td>
            `;

            body.appendChild(tr);

        });


        const totalRow = document.createElement("tr");

        totalRow.className = "bill-total-row";

        totalRow.innerHTML = `
            <td colspan="5">
                Total Purchase Qty: ${totals.billQty}
                &nbsp; | &nbsp;
                Total Purchase Value: ${money(totals.billValue)}
            </td>
        `;

        body.appendChild(totalRow);

    });


    const count = document.getElementById("purchaseProductCount");

    if (count) {
        count.textContent =
            `${openingDraftProducts.length} Products`;
    }

    const qty = document.getElementById("allPurchaseQty");

    if (qty) {
        qty.textContent =
            `Total Purchase Qty: ${allQty}`;
    }

    const value = document.getElementById("allPurchaseValue");

    if (value) {
        value.textContent =
            `Total Purchase Value: ${money(allValue)}`;
    }
}


/* ADD BILL */

function addOpeningBill(productIndex) {

    openingDraftProducts[productIndex].bills.push({

        id: makeOpeningId(),

        qty: 0,

        rate: 0

    });

    renderPurchaseBills();
}


/* REMOVE BILL */

function removeOpeningBill(productIndex, billIndex) {

    openingDraftProducts[productIndex].bills.splice(
        billIndex,
        1
    );

    renderPurchaseBills();
}


/* UPDATE BILL */

function updateOpeningBill(
    productIndex,
    billIndex,
    field,
    value
) {

    openingDraftProducts[productIndex]
        .bills[billIndex][field] = numberValue(value);

    const bill = openingDraftProducts[productIndex]
        .bills[billIndex];

    const input = document.activeElement;

    const productRows = [
        ...document.querySelectorAll(
            "#openingPurchaseBillBody tr"
        )
    ];

    const billRows = productRows.filter(
        row => row.querySelector("input")
    );

    const targetRow = billRows.find(
        row => row.contains(input)
    );

    if (targetRow) {

        targetRow.querySelector(
            ".bill-value"
        ).textContent = money(
            numberValue(bill.qty) *
            numberValue(bill.rate)
        );

    }

    renderPurchaseBillTotalsOnly();
}


/* UPDATE PURCHASE TOTALS */

function renderPurchaseBillTotalsOnly() {

    const rows = [
        ...document.querySelectorAll(
            "#openingPurchaseBillBody tr"
        )
    ];

    let productIndex = -1;

    let allQty = 0;
    let allValue = 0;

    rows.forEach(row => {

        if (row.classList.contains("product-band")) {
            productIndex++;
        }

        if (
            row.classList.contains("bill-total-row") &&
            productIndex >= 0
        ) {

            const t = getProductBillTotals(
                openingDraftProducts[productIndex]
            );

            row.firstElementChild.textContent =
                `Total Purchase Qty: ${t.billQty} | Total Purchase Value: ${money(t.billValue)}`;

            allQty += t.billQty;

            allValue += t.billValue;
        }

    });


    const qty = document.getElementById("allPurchaseQty");

    if (qty) {
        qty.textContent =
            `Total Purchase Qty: ${allQty}`;
    }

    const value = document.getElementById("allPurchaseValue");

    if (value) {
        value.textContent =
            `Total Purchase Value: ${money(allValue)}`;
    }
}


/* =========================================================
   PART 09 : STEP 3 - OPENING SUMMARY
========================================================= */

function renderOpeningSummary() {

    const body = document.getElementById(
        "openingSummaryBody"
    );

    if (!body) return;

    body.innerHTML = "";

    let grandQty = 0;
    let grandValue = 0;

    openingDraftProducts.forEach(product => {

        const t = getProductBillTotals(product);

        grandQty += t.totalQty;

        grandValue += t.openingValue;

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${escapeHtml(product.name)}</td>

            <td>${numberValue(product.openingQty)}</td>

            <td>${t.billQty}</td>

            <td><b>${t.totalQty}</b></td>

            <td>${money(t.billValue)}</td>

            <td>${money(t.averageRate)}</td>

            <td><b>${money(t.openingValue)}</b></td>
        `;

        body.appendChild(tr);

    });


    const count = document.getElementById("summaryProductCount");

    if (count) {
        count.textContent =
            `${openingDraftProducts.length} Products`;
    }

    const qty = document.getElementById("summaryGrandQty");

    if (qty) {
        qty.textContent =
            `Grand Total Qty: ${grandQty}`;
    }

    const value = document.getElementById("summaryGrandValue");

    if (value) {
        value.textContent =
            `Grand Total Opening Value: ${money(grandValue)}`;
    }
}


/* =========================================================
   PART 10 : STEP 4 - FINAL OPENING REVIEW
========================================================= */

function renderOpeningFinalReview() {

    const body = document.getElementById(
        "openingFinalReview"
    );

    if (!body) return;

    let grandQty = 0;
    let grandValue = 0;

    const rows = openingDraftProducts.map(product => {

        const t = getProductBillTotals(product);

        grandQty += t.totalQty;

        grandValue += t.openingValue;

        return `
            <tr>
                <td>${escapeHtml(product.name)}</td>

                <td>${t.totalQty}</td>

                <td>${money(t.averageRate)}</td>

                <td>${money(t.openingValue)}</td>
            </tr>
        `;

    }).join("");


    body.innerHTML = `
        <div class="table-responsive">
            <table class="data-table">

                <thead>
                    <tr>
                        <th>Product Name</th>
                        <th>Final Qty</th>
                        <th>Average Rate</th>
                        <th>Opening Value</th>
                    </tr>
                </thead>

                <tbody>
                    ${rows}
                </tbody>

            </table>
        </div>
    `;


    const qty = document.getElementById("finalGrandQty");

    if (qty) {
        qty.textContent =
            `Final Stock Qty: ${grandQty}`;
    }

    const value = document.getElementById("finalGrandValue");

    if (value) {
        value.textContent =
            `Final Opening Value: ${money(grandValue)}`;
    }
}


/* =========================================================
   PART 11 : SAVE OPENING PRODUCT
   MONTH WISE SAVE
========================================================= */

function saveOpeningProduct() {

    if (!openingDraftProducts.length) {

        alert("No opening products to save.");

        return;
    }


    const period = getOpeningCurrentPeriod();

    const now = new Date().toISOString();


    const records = openingDraftProducts.map(product => {

        const t = getProductBillTotals(product);

        return {

            id: makeOpeningId(),

            name: product.name,

            openingQty: numberValue(product.openingQty),

            bills: (product.bills || []).map(b => ({

                id: b.id || makeOpeningId(),

                qty: numberValue(b.qty),

                rate: numberValue(b.rate)

            })),

            totalBillQty: t.billQty,

            totalBillValue: t.billValue,

            averageRate: t.averageRate,

            totalOpeningQty: t.totalQty,

            totalOpeningValue: t.openingValue,

            year: period.year,

            month: period.month,

            period: period.period,

            savedAt: now

        };

    });


    // UPDATE ONLY SAME PRODUCT IN SAME MONTH

    records.forEach(record => {

        const index = savedOpeningProducts.findIndex(item => {

            const sameName =
                String(item.name).toLowerCase() ===
                String(record.name).toLowerCase();

            const samePeriod = openingRecordBelongsToPeriod(
                item,
                record.year,
                record.month
            );

            return sameName && samePeriod;

        });


        if (index >= 0) {

            savedOpeningProducts[index] = record;

        } else {

            savedOpeningProducts.push(record);

        }

    });


    // SAVE ALL MONTHS

    saveOpeningStorage();


    // REFRESH SELECTED MONTH

    renderSavedOpeningProducts();


    // CLEAR DRAFT

    openingDraftProducts = [];

    maxOpeningStepReached = 1;

    currentOpeningStep = 1;


    const productBody = document.getElementById(
        "openingProductInputContainer"
    );

    if (productBody) {
        productBody.innerHTML = "";
    }


    const billBody = document.getElementById(
        "openingPurchaseBillBody"
    );

    if (billBody) {
        billBody.innerHTML = "";
    }


    const summaryBody = document.getElementById(
        "openingSummaryBody"
    );

    if (summaryBody) {
        summaryBody.innerHTML = "";
    }


    const finalReview = document.getElementById(
        "openingFinalReview"
    );

    if (finalReview) {
        finalReview.innerHTML = "";
    }


    // RESET STEP 1

    addOpeningProductRow();


    // RESET PURCHASE TOTALS

    const count = document.getElementById("purchaseProductCount");

    if (count) {
        count.textContent = "0 Products";
    }

    const qty = document.getElementById("allPurchaseQty");

    if (qty) {
        qty.textContent = "Total Purchase Qty: 0";
    }

    const value = document.getElementById("allPurchaseValue");

    if (value) {
        value.textContent = "Total Purchase Value: ₹0.00";
    }


    // RESET SUMMARY

    const summaryCount = document.getElementById("summaryProductCount");

    if (summaryCount) {
        summaryCount.textContent = "0 Products";
    }

    const summaryQty = document.getElementById("summaryGrandQty");

    if (summaryQty) {
        summaryQty.textContent = "Grand Total Qty: 0";
    }

    const summaryValue = document.getElementById("summaryGrandValue");

    if (summaryValue) {
        summaryValue.textContent = "Grand Total Opening Value: ₹0.00";
    }


    // RESET FINAL REVIEW TOTALS

    const finalQty = document.getElementById("finalGrandQty");

    if (finalQty) {
        finalQty.textContent = "Final Stock Qty: 0";
    }

    const finalValue = document.getElementById("finalGrandValue");

    if (finalValue) {
        finalValue.textContent = "Final Opening Value: ₹0.00";
    }


    // RETURN TO STEP 1

    showOpeningStep(1);


    const message = document.getElementById("openingSaveMessage");

    if (message) {

        message.textContent =
            "Opening Value Saved Successfully!";

    }


    alert(
        `Opening Value Saved Successfully for ${period.month} ${period.year}!`
    );
}


/* =========================================================
   PART 12 : SAVED PRODUCT LIST
   SHOW SELECTED MONTH ONLY
========================================================= */

function renderSavedOpeningProducts() {

    const body = document.getElementById(
        "openingProductTableBody"
    );

    if (!body) return;

    body.innerHTML = "";


    const period = getOpeningCurrentPeriod();

    const records = getOpeningPeriodRecords(
        period.year,
        period.month
    );


    if (!records.length) {

        body.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    No opening products saved for
                    ${escapeHtml(period.month)} ${period.year}.
                </td>
            </tr>
        `;


        const count = document.getElementById("openingEntryCount");

        if (count) {
            count.textContent = "0 Entries";
        }

        updateOpeningCards();

        return;
    }


    records.forEach((product, index) => {

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${index + 1}</td>

            <td>${escapeHtml(product.name)}</td>

            <td>${numberValue(product.openingQty)}</td>

            <td>${numberValue(product.totalBillQty)}</td>

            <td>${money(product.averageRate)}</td>

            <td>
                <b>${money(product.totalOpeningValue)}</b>
            </td>

            <td>
                <button
                    type="button"
                    class="btn btn-danger"
                    onclick="deleteOpeningRecord('${product.id}')">
                    Delete
                </button>
            </td>
        `;

        body.appendChild(tr);

    });


    const count = document.getElementById("openingEntryCount");

    if (count) {
        count.textContent = `${records.length} Entries`;
    }

    updateOpeningCards();
}


/* =========================================================
   PART 13 : DELETE SAVED PRODUCT
========================================================= */

function deleteOpeningRecord(id) {

    if (!confirm(
        "Delete this saved opening product?"
    )) return;


    savedOpeningProducts = savedOpeningProducts.filter(
        product => product.id !== id
    );


    saveOpeningStorage();

    renderSavedOpeningProducts();
}


/* =========================================================
   PART 14 : UPDATE MONTHLY SUMMARY CARDS
========================================================= */

function updateOpeningCards() {

    const period = getOpeningCurrentPeriod();

    const records = getOpeningPeriodRecords(
        period.year,
        period.month
    );


    const totalValue = records.reduce(
        (sum, p) =>
            sum + numberValue(p.totalOpeningValue),
        0
    );


    const totalQty = records.reduce(
        (sum, p) =>
            sum + numberValue(p.totalOpeningQty),
        0
    );


    const valueElement = document.getElementById(
        "totalOpeningValue"
    );

    if (valueElement) {
        valueElement.textContent = money(totalValue);
    }


    const productsElement = document.getElementById(
        "totalOpeningProducts"
    );

    if (productsElement) {
        productsElement.textContent = records.length;
    }


    const stockElement = document.getElementById(
        "totalOpeningStock"
    );

    if (stockElement) {
        stockElement.textContent = totalQty;
    }
}


/* =========================================================
   PART 15 : HTML SECURITY
========================================================= */

function escapeHtml(value) {

    return String(value).replace(/[&<>"']/g, char => ({

        "&": "&amp;",

        "<": "&lt;",

        ">": "&gt;",

        '"': "&quot;",

        "'": "&#39;"

    })[char]);

}


/* =========================================================
   PART 16 : MONTH CHANGE REFRESH
========================================================= */

function refreshOpeningForSelectedMonth() {

    renderSavedOpeningProducts();

    updateOpeningCards();
}


/* =========================================================
   PART 17 : INITIALIZE MODULE
========================================================= */

document.addEventListener("DOMContentLoaded", () => {


    // INITIAL STEP SETTINGS

    openingDraftProducts = [];

    maxOpeningStepReached = 1;

    currentOpeningStep = 1;


    // CLEAN ENTRY FORM

    const productBody = document.getElementById(
        "openingProductInputContainer"
    );

    if (productBody) {
        productBody.innerHTML = "";
    }


    const billBody = document.getElementById(
        "openingPurchaseBillBody"
    );

    if (billBody) {
        billBody.innerHTML = "";
    }


    const summaryBody = document.getElementById(
        "openingSummaryBody"
    );

    if (summaryBody) {
        summaryBody.innerHTML = "";
    }


    const finalReview = document.getElementById(
        "openingFinalReview"
    );

    if (finalReview) {
        finalReview.innerHTML = "";
    }


    // ADD ONE BLANK PRODUCT ROW

    addOpeningProductRow();


    // STEP CARDS DISPLAY ONLY

    disableOpeningStepCardClicks();


    // SHOW SELECTED MONTH RECORDS

    renderSavedOpeningProducts();


    // MONTH / YEAR CHANGE EVENTS

    const yearSelect = document.getElementById("moneyYear");

    const monthSelect = document.getElementById("moneyMonth");


    if (yearSelect) {

        yearSelect.addEventListener(
            "change",
            refreshOpeningForSelectedMonth
        );

    }


    if (monthSelect) {

        monthSelect.addEventListener(
            "change",
            refreshOpeningForSelectedMonth
        );

    }


    // ALWAYS START FROM STEP 1

    showOpeningStep(1);

});


/* =========================================================
   END OF OPENING VALUE MODULE
========================================================= */

/* =========================================================
   13. PURCHASE VALUE
   COMPANY DROPDOWN FROM PRODUCT MANAGEMENT
   SEPARATE FROM STOCK PURCHASE
========================================================= */


/* =========================================================
   13.1 COMPANY DROPDOWN
========================================================= */

function getPurchaseCompanyOptions(selectedCompany = "") {

    const companies = [
        ...new Map(
            products
                .map(p => (p.company || "").trim())
                .filter(Boolean)
                .map(c => [c.toLowerCase(), c])
        ).values()
    ];

    // Preserve an older saved company name.
    if (
        selectedCompany &&
        !companies.some(
            c => c.toLowerCase() === selectedCompany.toLowerCase()
        )
    ) {
        companies.push(selectedCompany);
    }

    return `
        <option value="">Choose Company</option>
        ${companies.map(c => `
            <option value="${escapeHTML(c)}"
                ${c === selectedCompany ? "selected" : ""}>
                ${escapeHTML(c)}
            </option>
        `).join("")}
    `;
}


/* =========================================================
   13.2 REFRESH COMPANY DROPDOWNS
========================================================= */

function refreshPurchaseCompanyDropdowns() {

    document.querySelectorAll(
        '[id^="purchaseValueCompany"]'
    ).forEach(oldElement => {

        const selected = oldElement.value || "";

        // Convert the original HTML input into a dropdown.
        if (oldElement.tagName !== "SELECT") {

            const select = document.createElement("select");

            select.id = oldElement.id;
            select.className = oldElement.className || "";

            oldElement.replaceWith(select);

            select.innerHTML = getPurchaseCompanyOptions(selected);

            select.value = selected;

        } else {

            oldElement.innerHTML =
                getPurchaseCompanyOptions(selected);

            oldElement.value = selected;
        }
    });
}


/* =========================================================
   13.3 DEFAULT DATE
========================================================= */

function getPurchaseValueDefaultDate() {

    const period = getMoneyPeriod();

    const month = String(
        monthNumber(period.month)
    ).padStart(2, "0");

    const monthStart = `${period.year}-${month}-01`;

    const today = todayString();

    const lastDay = new Date(
        Number(period.year),
        Number(month),
        0
    ).getDate();

    const monthEnd =
        `${period.year}-${month}-${String(lastDay).padStart(2, "0")}`;

    if (today >= monthStart && today <= monthEnd) {
        return today;
    }

    return monthStart;
}


/* =========================================================
   13.4 ADD PURCHASE VALUE ROW
========================================================= */

function addPurchaseValueRow() {

    const tbody = $("purchaseValueList");

    if (!tbody) return;

    purchaseValueRowCounter++;

    const rowId = purchaseValueRowCounter;

    const row = document.createElement("tr");

    row.className = "purchase-value-row";
    row.dataset.row = rowId;

    row.innerHTML = `
        <td>${rowId}</td>

        <td>
            <input
                type="date"
                id="purchaseValueDate${rowId}"
            >
        </td>

        <td>
            <select id="purchaseValueCompany${rowId}">
                ${getPurchaseCompanyOptions()}
            </select>
        </td>

        <td>
            <input
                type="number"
                id="purchaseValueTotalAmount${rowId}"
                min="0"
                step="0.01"
                placeholder="Enter total amount"
            >
        </td>

        <td>
            <button
                type="button"
                onclick="savePurchaseValueRow(${rowId})"
            >
                Save
            </button>

            <button
                type="button"
                class="action-btn btn-delete"
                onclick="removePurchaseValueRow(${rowId})"
            >
                Delete
            </button>
        </td>
    `;

    tbody.appendChild(row);

    const dateInput = $(`purchaseValueDate${rowId}`);

    if (dateInput) {
        dateInput.value = getPurchaseValueDefaultDate();
    }
}


/* =========================================================
   13.5 SAVE / UPDATE PURCHASE VALUE
========================================================= */

function savePurchaseValueRow(rowId) {

    const date =
        $(`purchaseValueDate${rowId}`)?.value || "";

    const company =
        $(`purchaseValueCompany${rowId}`)?.value || "";

    const amountInput =
        $(`purchaseValueTotalAmount${rowId}`)?.value ?? "";

    const amount = number(amountInput);

    if (!date) {
        return alert("Please select a date.");
    }

    if (!company) {
        return alert("Please choose a company.");
    }

    if (
        amountInput.trim() === "" ||
        !Number.isFinite(amount) ||
        amount < 0
    ) {
        return alert("Please enter a valid total amount.");
    }

    const period = getMoneyPeriod();

    if (!dateBelongsToPeriod(date, period.year, period.month)) {
        return alert("Date must be inside the selected month.");
    }

    const periodKey = getPeriodKey(
        period.year,
        period.month
    );

    const row = document.querySelector(
        `.purchase-value-row[data-row="${rowId}"]`
    );

    const recordId = row?.dataset.recordId || "";

    // UPDATE EXISTING RECORD

    if (recordId) {

        const existing = purchaseValueList.find(
            item => item.id === recordId
        );

        if (!existing) {
            return alert("Record not found.");
        }

        existing.date = date;
        existing.company = company;
        existing.amount = amount;
        existing.year = period.year;
        existing.month = period.month;
        existing.period = periodKey;

    }

    // CREATE NEW RECORD

    else {

        const newRecord = {
            id: uid(),
            date,
            company,
            amount,
            year: period.year,
            month: period.month,
            period: periodKey
        };

        purchaseValueList.push(newRecord);

        if (row) {
            row.dataset.recordId = newRecord.id;
        }
    }

    savePurchaseValues();

    renderPurchaseValueTotal();
    renderPurchaseValueSection();
    renderMoneyDashboard();

    alert("Purchase value saved successfully.");
}


/* =========================================================
   13.6 REMOVE ROW
========================================================= */

function removePurchaseValueRow(rowId) {

    const row = document.querySelector(
        `.purchase-value-row[data-row="${rowId}"]`
    );

    if (!row) return;

    if (!confirm("Delete this purchase value record?")) {
        return;
    }

    const recordId = row.dataset.recordId || "";

    if (recordId) {

        purchaseValueList = purchaseValueList.filter(
            item => item.id !== recordId
        );

        savePurchaseValues();
    }

    row.remove();

    renumberPurchaseValueRows();

    renderPurchaseValueTotal();
    renderMoneyDashboard();
}


/* =========================================================
   13.7 DELETE SAVED RECORD
========================================================= */

function deletePurchaseValue(id) {

    if (!confirm("Delete this purchase value record?")) {
        return;
    }

    purchaseValueList = purchaseValueList.filter(
        item => item.id !== id
    );

    savePurchaseValues();

    renderPurchaseValueSection();
    renderMoneyDashboard();
}


/* =========================================================
   13.8 RENUMBER ROWS
========================================================= */

function renumberPurchaseValueRows() {

    const tbody = $("purchaseValueList");

    if (!tbody) return;

    tbody.querySelectorAll("tr").forEach((row, index) => {

        if (row.cells[0]) {
            row.cells[0].textContent = index + 1;
        }

    });
}


/* =========================================================
   13.9 MONTHLY PURCHASE VALUE TOTAL
========================================================= */

function renderPurchaseValueTotal() {

    const period = getMoneyPeriod();

    const records = getMonthlyPurchaseValues(
        period.year,
        period.month
    );

    const total = records.reduce(
        (sum, item) => {
            return sum + number(item.amount ?? item.total);
        },
        0
    );

    setText("sumTotalPurVal", money(total));
}


/* =========================================================
   13.10 RENDER MONTHLY PURCHASE VALUE RECORDS
========================================================= */

function renderPurchaseValueSection() {

    const tbody = $("purchaseValueList");

    if (!tbody) return;

    const period = getMoneyPeriod();

    const records = getMonthlyPurchaseValues(
        period.year,
        period.month
    );

    tbody.innerHTML = "";

    purchaseValueRowCounter = 0;

    records.forEach(record => {

        purchaseValueRowCounter++;

        const rowId = purchaseValueRowCounter;

        const row = document.createElement("tr");

        row.className = "purchase-value-row";

        row.dataset.row = rowId;
        row.dataset.recordId = record.id;

        row.innerHTML = `
            <td>${rowId}</td>

            <td>
                <input
                    type="date"
                    id="purchaseValueDate${rowId}"
                    value="${escapeHTML(record.date || "")}"
                >
            </td>

            <td>
                <select id="purchaseValueCompany${rowId}">
                    ${getPurchaseCompanyOptions(
                        record.company || record.product || ""
                    )}
                </select>
            </td>

            <td>
                <input
                    type="number"
                    id="purchaseValueTotalAmount${rowId}"
                    value="${number(record.amount ?? record.total)}"
                    min="0"
                    step="0.01"
                    placeholder="Enter total amount"
                >
            </td>

            <td>
                <button
                    type="button"
                    onclick="savePurchaseValueRow(${rowId})"
                >
                    Save
                </button>

                <button
                    type="button"
                    class="action-btn btn-delete"
                    onclick="removePurchaseValueRow(${rowId})"
                >
                    Delete
                </button>
            </td>
        `;

        tbody.appendChild(row);

    });

    renderPurchaseValueTotal();
}

/* =========================================================
   SHOP MANAGEMENT APP
   CLOSING VALUE - COMPLETE 6 STEP JAVASCRIPT
   Includes Multiple Purchase Bills Per Product
========================================================= */

(function () {
    "use strict";

    /* =====================================
       CONFIGURATION
    ===================================== */

    const STORAGE_KEY = "shopClosingValueRecords";

    function getSelectedPeriod() {
        const period = getMoneyPeriod();
        return {
            year: Number(period.year),
            month: getMonthName(period.month),
            key: getPeriodKey(period.year, period.month)
        };
    }

    function recordBelongsToPeriod(record, period) {
        if (record.period) return record.period === period.key;
        if (record.year != null && record.month != null) {
            return Number(record.year) === period.year &&
                getMonthName(record.month) === period.month;
        }
        return dateBelongsToPeriod(record.date, period.year, period.month);
    }

    function getCurrentPeriodRecords() {
        const period = getSelectedPeriod();
        return records.filter(record => recordBelongsToPeriod(record, period));
    }

    let products = [];
    let records = [];
    let currentStep = 1;

    let nextProductId = 1;
    let nextBillId = 1;

    const $ = id => document.getElementById(id);

    const number = value => {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n : 0;
    };

    const money = value =>
        "₹" + number(value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);


    /* =====================================
       PRODUCT DATA
    ===================================== */

/* =====================================
   PRODUCT DATA
   PRODUCT MODULE CONNECTION
===================================== */

function getProductCatalog() {
    try {
        const saved = JSON.parse(
            localStorage.getItem("myBusinessProducts") || "[]"
        );

        return Array.isArray(saved) ? saved : [];

    } catch (error) {
        return [];
    }
}

function renderClosingProductSuggestions() {

    let datalist = $("closingProductNameSuggestions");

    if (!datalist) {
        datalist = document.createElement("datalist");
        datalist.id = "closingProductNameSuggestions";
        document.body.appendChild(datalist);
    }

    const catalog = getProductCatalog();

    const uniqueNames = [
        ...new Set(
            catalog
                .map(item => String(item.name || "").trim())
                .filter(Boolean)
        )
    ];

    datalist.innerHTML = uniqueNames.map(name => `
        <option value="${escapeHTML(name)}"></option>
    `).join("");
}

function createProduct() {
    return {
        id: nextProductId++,
        name: "",
        openingQty: "",
        openingRate: "",
        purchaseBills: [],
        closingQty: ""
    };
}

function getProduct(id) {
    return products.find(p => Number(p.id) === Number(id));
}

    /* =====================================
       PURCHASE BILL CALCULATIONS
    ===================================== */

    function getPurchaseQty(p) {
        return (p.purchaseBills || []).reduce(
            (sum, bill) => sum + number(bill.qty),
            0
        );
    }

    function getPurchaseValue(p) {
        return (p.purchaseBills || []).reduce(
            (sum, bill) =>
                sum + (number(bill.qty) * number(bill.rate)),
            0
        );
    }


    /* =====================================
       STOCK CALCULATIONS
    ===================================== */

    function getOpeningValue(p) {
        return number(p.openingQty) * number(p.openingRate);
    }

    function getAvailableQty(p) {
        return number(p.openingQty) + getPurchaseQty(p);
    }

    function getTotalStockValue(p) {
        return getOpeningValue(p) + getPurchaseValue(p);
    }

    function getAverageRate(p) {
        const qty = getAvailableQty(p);

        return qty > 0
            ? getTotalStockValue(p) / qty
            : 0;
    }

    function getClosingValue(p) {
        return number(p.closingQty) * getAverageRate(p);
    }


    /* =====================================
       HELPER
    ===================================== */

    function setText(id, value) {
        const element = $(id);

        if (element) {
            element.textContent = value;
        }
    }

    function updateCounts() {
        const count = products.length;

        setText("openingClosingCount", count + " Products");
        setText("purchaseClosingCount", count + " Products");
        setText("availableClosingCount", count + " Products");
        setText("averageClosingCount", count + " Products");
        setText("closingEntryCount", count + " Products");
        setText("finalClosingCount", count + " Products");
    }



/* =====================================
   STEP 1
   OPENING STOCK
   PRODUCT AUTOCOMPLETE
===================================== */

function renderOpening() {

    const tbody = $("closingOpeningBody");

    if (!tbody) return;

    tbody.innerHTML = "";

    renderClosingProductSuggestions();

    products.forEach(p => {

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>
                <input
                    type="text"
                    placeholder="Search Product Name"
                    value="${escapeHTML(p.name)}"
                    list="closingProductNameSuggestions"
                    autocomplete="off"
                    data-id="${p.id}"
                    data-field="name"
                >
            </td>

            <td>
                <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Opening Qty"
                    value="${escapeHTML(p.openingQty)}"
                    data-id="${p.id}"
                    data-field="openingQty"
                >
            </td>

            <td>
                <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Opening Rate"
                    value="${escapeHTML(p.openingRate)}"
                    data-id="${p.id}"
                    data-field="openingRate"
                >
            </td>

            <td>
                <strong class="opening-value">
                    ${money(getOpeningValue(p))}
                </strong>
            </td>

            <td>
                <button
                    type="button"
                    class="closing-cancel-btn"
                    data-remove-product="${p.id}"
                >
                    Remove
                </button>
            </td>
        `;

        tbody.appendChild(tr);
    });

    updateCounts();
}

    /* =====================================
       ADD PRODUCT
    ===================================== */

    function addProduct() {
        products.push(createProduct());

        renderOpening();
    }


    /* =====================================
       STEP 2
       PURCHASE STOCK - MULTIPLE BILLS
    ===================================== */

    function renderPurchase() {
        const tbody = $("closingPurchaseBody");

        if (!tbody) return;

        tbody.innerHTML = "";

        products.forEach(p => {

            if (!p.purchaseBills) {
                p.purchaseBills = [];
            }

            /* PRODUCT HEADING */

            const productRow = document.createElement("tr");

            productRow.innerHTML = `
                <td colspan="4" style="background:#f1f5ff;">
                    <div style="
                        display:flex;
                        justify-content:space-between;
                        align-items:center;
                        flex-wrap:wrap;
                        gap:10px;
                    ">
                        <strong>${escapeHTML(p.name)}</strong>

                        <button
                            type="button"
                            class="closing-add-btn"
                            data-add-bill="${p.id}"
                        >
                            + Add Bill
                        </button>
                    </div>
                </td>
            `;

            tbody.appendChild(productRow);


            /* PURCHASE BILL ROWS */

            p.purchaseBills.forEach((bill, index) => {

                const billValue =
                    number(bill.qty) * number(bill.rate);

                const tr = document.createElement("tr");

                tr.innerHTML = `
                    <td>
                        <strong>Bill ${index + 1}</strong>

                        <button
                            type="button"
                            class="closing-cancel-btn"
                            data-remove-bill="${p.id}"
                            data-bill-id="${bill.id}"
                            style="padding:5px 8px;margin-left:5px;"
                        >
                            ×
                        </button>
                    </td>

                    <td>
                        <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="Bill Qty"
                            value="${escapeHTML(bill.qty)}"
                            data-product-id="${p.id}"
                            data-bill-id="${bill.id}"
                            data-field="qty"
                        >
                    </td>

                    <td>
                        <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="Bill Rate"
                            value="${escapeHTML(bill.rate)}"
                            data-product-id="${p.id}"
                            data-bill-id="${bill.id}"
                            data-field="rate"
                        >
                    </td>

                    <td>
                        <strong class="bill-value">
                            ${money(billValue)}
                        </strong>
                    </td>
                `;

                tbody.appendChild(tr);
            });


            /* PRODUCT PURCHASE TOTAL */

            const totalRow = document.createElement("tr");

            totalRow.innerHTML = `
                <td colspan="4" style="
                    text-align:right;
                    background:#f8fafc;
                    padding:14px;
                ">
                    <strong>
                        Total Purchase Qty:
                        <span data-total-qty="${p.id}">
                            ${getPurchaseQty(p)}
                        </span>

                        &nbsp; | &nbsp;

                        Total Purchase Value:
                        <span data-total-value="${p.id}">
                            ${money(getPurchaseValue(p))}
                        </span>
                    </strong>
                </td>
            `;

            tbody.appendChild(totalRow);
        });

        updateCounts();
    }


    /* =====================================
       ADD PURCHASE BILL
    ===================================== */

    function addPurchaseBill(productId) {
        const p = getProduct(productId);

        if (!p) return;

        if (!p.purchaseBills) {
            p.purchaseBills = [];
        }

        p.purchaseBills.push({
            id: nextBillId++,
            qty: "",
            rate: ""
        });

        renderPurchase();
    }


    /* =====================================
       UPDATE PURCHASE TOTAL WITHOUT
       REBUILDING INPUT FIELDS
    ===================================== */

    function updatePurchaseTotal(p) {
        const qtyElement = document.querySelector(
            `[data-total-qty="${p.id}"]`
        );

        const valueElement = document.querySelector(
            `[data-total-value="${p.id}"]`
        );

        if (qtyElement) {
            qtyElement.textContent = getPurchaseQty(p);
        }

        if (valueElement) {
            valueElement.textContent = money(getPurchaseValue(p));
        }
    }
    /* =====================================
       STEP 3
       AVAILABLE STOCK
    ===================================== */

    function renderAvailable() {
        const tbody = $("closingAvailableBody");

        if (!tbody) return;

        tbody.innerHTML = "";

        let totalOpeningQty = 0;
        let totalPurchaseQty = 0;
        let totalAvailableQty = 0;

        let totalOpeningValue = 0;
        let totalPurchaseValue = 0;
        let totalStockValue = 0;

        products.forEach(p => {

            const openingQty = number(p.openingQty);
            const purchaseQty = getPurchaseQty(p);
            const availableQty = getAvailableQty(p);

            const openingValue = getOpeningValue(p);
            const purchaseValue = getPurchaseValue(p);
            const stockValue = getTotalStockValue(p);

            totalOpeningQty += openingQty;
            totalPurchaseQty += purchaseQty;
            totalAvailableQty += availableQty;

            totalOpeningValue += openingValue;
            totalPurchaseValue += purchaseValue;
            totalStockValue += stockValue;

            const tr = document.createElement("tr");

            tr.innerHTML = `
                <td><strong>${escapeHTML(p.name)}</strong></td>
                <td>${openingQty}</td>
                <td>${purchaseQty}</td>
                <td><strong>${availableQty}</strong></td>
                <td>${money(openingValue)}</td>
                <td>${money(purchaseValue)}</td>
                <td><strong>${money(stockValue)}</strong></td>
            `;

            tbody.appendChild(tr);
        });

        setText("availableOpeningQty", totalOpeningQty);
        setText("availablePurchaseQty", totalPurchaseQty);
        setText("availableTotalQty", totalAvailableQty);

        setText("availableOpeningValue", money(totalOpeningValue));
        setText("availablePurchaseValue", money(totalPurchaseValue));
        setText("availableTotalValue", money(totalStockValue));

        updateCounts();
    }


    /* =====================================
       STEP 4
       AVERAGE RATE
    ===================================== */

    function renderAverage() {
        const tbody = $("closingAverageBody");

        if (!tbody) return;

        tbody.innerHTML = "";

        let totalValue = 0;

        products.forEach(p => {

            const availableQty = getAvailableQty(p);
            const stockValue = getTotalStockValue(p);
            const averageRate = getAverageRate(p);

            totalValue += stockValue;

            const tr = document.createElement("tr");

            tr.innerHTML = `
                <td><strong>${escapeHTML(p.name)}</strong></td>
                <td>${availableQty}</td>
                <td>${money(stockValue)}</td>
                <td><strong>${money(averageRate)}</strong></td>
            `;

            tbody.appendChild(tr);
        });

        setText("averageTotalValue", money(totalValue));

        updateCounts();
    }


    /* =====================================
       STEP 5
       CLOSING STOCK ENTRY
    ===================================== */

    function renderClosingEntry() {
        const tbody = $("closingEntryBody");

        if (!tbody) return;

        tbody.innerHTML = "";

        products.forEach(p => {

            const availableQty = getAvailableQty(p);

            const tr = document.createElement("tr");

            tr.innerHTML = `
                <td><strong>${escapeHTML(p.name)}</strong></td>

                <td>${availableQty}</td>

                <td>${money(getAverageRate(p))}</td>

                <td>
                    <input
                        type="number"
                        min="0"
                        max="${availableQty}"
                        step="any"
                        placeholder="Closing Qty"
                        value="${escapeHTML(p.closingQty)}"
                        data-id="${p.id}"
                        data-field="closingQty"
                    >
                </td>
            `;

            tbody.appendChild(tr);
        });

        updateCounts();
    }


    /* =====================================
       STEP 6
       FINAL CLOSING VALUE
    ===================================== */

    function renderFinalClosing() {
        const tbody = $("finalClosingValueBody");

        if (!tbody) return;

        tbody.innerHTML = "";

        let totalClosingQty = 0;
        let totalClosingValue = 0;

        products.forEach(p => {

            const availableQty = getAvailableQty(p);
            const averageRate = getAverageRate(p);
            const closingQty = number(p.closingQty);
            const closingValue = getClosingValue(p);

            totalClosingQty += closingQty;
            totalClosingValue += closingValue;

            const tr = document.createElement("tr");

            tr.innerHTML = `
                <td><strong>${escapeHTML(p.name)}</strong></td>
                <td>${availableQty}</td>
                <td>${money(averageRate)}</td>
                <td>${closingQty}</td>
                <td><strong>${money(closingValue)}</strong></td>
            `;

            tbody.appendChild(tr);
        });

        setText("finalClosingQty", totalClosingQty);
        setText("finalClosingValue", money(totalClosingValue));

        setText("finalSummaryQty", totalClosingQty);
        setText("finalSummaryValue", money(totalClosingValue));

        updateCounts();
    }


    /* =====================================
       STEP NAVIGATION
    ===================================== */

    function showStep(step) {
        currentStep = step;

        for (let i = 1; i <= 6; i++) {
            const card = $("closingStep" + i);

            if (card) {
                card.style.display = i === step ? "" : "none";
            }
        }

        document.querySelectorAll(
            "#moneyClosing .closing-step"
        ).forEach(item => {
            item.classList.toggle(
                "active",
                Number(item.dataset.step) === step
            );
        });

        if (step === 1) renderOpening();
        if (step === 2) renderPurchase();
        if (step === 3) renderAvailable();
        if (step === 4) renderAverage();
        if (step === 5) renderClosingEntry();
        if (step === 6) renderFinalClosing();
    }


    /* =====================================
       VALIDATION - STEP 1
    ===================================== */

    function validateOpening() {

        if (products.length === 0) {
            alert("Please add at least one product.");
            return false;
        }

        const names = [];

        for (const p of products) {

            p.name = String(p.name || "").trim();

            if (!p.name) {
                alert("Please enter all Product Names.");
                return false;
            }

            if (
                p.openingQty === "" ||
                number(p.openingQty) < 0
            ) {
                alert("Please enter Opening Quantity for " + p.name);
                return false;
            }

            if (
                p.openingRate === "" ||
                number(p.openingRate) < 0
            ) {
                alert("Please enter Opening Rate for " + p.name);
                return false;
            }

            const normalized = p.name.toLowerCase();

            if (names.includes(normalized)) {
                alert("Duplicate Product Name: " + p.name);
                return false;
            }

            names.push(normalized);
        }

        return true;
    }


    /* =====================================
       VALIDATION - STEP 2
    ===================================== */

    function validatePurchase() {

        for (const p of products) {

            for (const bill of p.purchaseBills || []) {

                if (
                    bill.qty === "" ||
                    bill.rate === ""
                ) {
                    alert(
                        "Please complete all Purchase Bills for " + p.name
                    );

                    return false;
                }

                if (
                    number(bill.qty) < 0 ||
                    number(bill.rate) < 0
                ) {
                    alert(
                        "Purchase Qty and Rate cannot be negative."
                    );

                    return false;
                }
            }
        }

        return true;
    }


    /* =====================================
       VALIDATION - STEP 5
    ===================================== */

    function validateClosing() {

        for (const p of products) {

            if (
                p.closingQty === "" ||
                number(p.closingQty) < 0
            ) {
                alert("Please enter Closing Qty for " + p.name);
                return false;
            }

            if (number(p.closingQty) > getAvailableQty(p)) {
                alert(
                    "Closing Qty cannot exceed Available Qty for " +
                    p.name
                );

                return false;
            }
        }

        return true;
    }
      
/* =====================================
   STEP 1 INPUT EVENTS
===================================== */

const openingBody = $("closingOpeningBody");

if (openingBody) {

    openingBody.addEventListener("input", function (event) {

        const input = event.target;

        if (!input.dataset.field) return;

        const p = getProduct(input.dataset.id);

        if (!p) return;

        p[input.dataset.field] = input.value;

        if (
            input.dataset.field === "openingQty" ||
            input.dataset.field === "openingRate"
        ) {

            const row = input.closest("tr");

            const valueCell = row?.querySelector(".opening-value");

            if (valueCell) {
                valueCell.textContent = money(getOpeningValue(p));
            }
        }
    });

    openingBody.addEventListener("click", function (event) {

        const removeButton = event.target.closest(
            "[data-remove-product]"
        );

        if (!removeButton) return;

        if (products.length <= 1) {
            alert("At least one Product is required.");
            return;
        }

        const id = Number(removeButton.dataset.removeProduct);

        products = products.filter(p => p.id !== id);

        renderOpening();
    });
}

    /* =====================================
       ADD PRODUCT BUTTON
    ===================================== */

    if ($("closingAddOpening")) {
        $("closingAddOpening").addEventListener(
            "click",
            addProduct
        );
    }


    /* =====================================
       STEP 2 PURCHASE EVENTS
    ===================================== */

    const purchaseBody = $("closingPurchaseBody");

    if (purchaseBody) {

        purchaseBody.addEventListener("click", function (event) {

            /* ADD BILL */

            const addButton = event.target.closest("[data-add-bill]");

            if (addButton) {
                addPurchaseBill(addButton.dataset.addBill);
                return;
            }

            /* REMOVE BILL */

            const removeButton = event.target.closest(
                "[data-remove-bill]"
            );

            if (removeButton) {

                const p = getProduct(
                    removeButton.dataset.removeBill
                );

                if (!p) return;

                p.purchaseBills = p.purchaseBills.filter(
                    bill =>
                        String(bill.id) !== removeButton.dataset.billId
                );

                renderPurchase();
            }
        });


        purchaseBody.addEventListener("input", function (event) {

            const input = event.target;

            if (!input.dataset.billId) return;

            const p = getProduct(input.dataset.productId);

            if (!p) return;

            const bill = p.purchaseBills.find(
                b => String(b.id) === input.dataset.billId
            );

            if (!bill) return;

            bill[input.dataset.field] = input.value;

            const row = input.closest("tr");

            const valueCell = row?.querySelector(".bill-value");

            if (valueCell) {
                valueCell.textContent = money(
                    number(bill.qty) * number(bill.rate)
                );
            }

            updatePurchaseTotal(p);
        });
    }


    /* =====================================
       STEP 5 CLOSING INPUT EVENTS
    ===================================== */

    const closingBody = $("closingEntryBody");

    if (closingBody) {

        closingBody.addEventListener("input", function (event) {

            const input = event.target;

            if (input.dataset.field !== "closingQty") return;

            const p = getProduct(input.dataset.id);

            if (!p) return;

            p.closingQty = input.value;
        });
    }


    /* =====================================
       STEP 1 BUTTONS
    ===================================== */

    if ($("closingNext1")) {
        $("closingNext1").addEventListener("click", function () {

            if (!validateOpening()) return;

            showStep(2);
        });
    }

    if ($("closingCancel1")) {
        $("closingCancel1").addEventListener("click", function () {

            if (!confirm("Cancel this Closing Value entry?")) return;

            products = [createProduct()];

            showStep(1);
        });
    }


    /* =====================================
       STEP 2 BUTTONS
    ===================================== */

    if ($("closingBack2")) {
        $("closingBack2").addEventListener(
            "click",
            () => showStep(1)
        );
    }

    if ($("closingNext2")) {
        $("closingNext2").addEventListener("click", function () {

            if (!validatePurchase()) return;

            showStep(3);
        });
    }


    /* =====================================
       STEP 3 BUTTONS
    ===================================== */

    if ($("closingBack3")) {
        $("closingBack3").addEventListener(
            "click",
            () => showStep(2)
        );
    }

    if ($("closingNext3")) {
        $("closingNext3").addEventListener(
            "click",
            () => showStep(4)
        );
    }


    /* =====================================
       STEP 4 BUTTONS
    ===================================== */

    if ($("closingBack4")) {
        $("closingBack4").addEventListener(
            "click",
            () => showStep(3)
        );
    }

    if ($("closingNext4")) {
        $("closingNext4").addEventListener(
            "click",
            () => showStep(5)
        );
    }


    /* =====================================
       STEP 5 BUTTONS
    ===================================== */

    if ($("closingBack5")) {
        $("closingBack5").addEventListener(
            "click",
            () => showStep(4)
        );
    }

    if ($("closingNext5")) {
        $("closingNext5").addEventListener("click", function () {

            if (!validateClosing()) return;

            showStep(6);
        });
    }


    /* =====================================
       STEP 6 BACK BUTTON
    ===================================== */

    if ($("closingBack6")) {
        $("closingBack6").addEventListener(
            "click",
            () => showStep(5)
        );
    }


    /* =====================================
       SAVE FINAL CLOSING
    ===================================== */

    if ($("closingSaveFinal")) {

        $("closingSaveFinal").addEventListener(
            "click",
            function () {

                if (!validateClosing()) return;

                if (!confirm("Save Final Closing Value?")) return;

                const period = getSelectedPeriod();

                const today = new Date();

                const isCurrentMonth =
                    period.year === today.getFullYear() &&
                    period.month === getMonthName(today.getMonth());

                const date = isCurrentMonth
                    ? todayString()
                    : [
                        period.year,
                        String(monthNumber(period.month) + 1).padStart(2, "0"),
                        "01"
                    ].join("-");

                const batchId = Date.now();

                const newRecords = products.map(p => ({

                    batchId: batchId,
                    date: date,

                    year: period.year,
                    month: period.month,
                    period: period.key,

                    productName: p.name,

                    openingQty: number(p.openingQty),
                    openingRate: number(p.openingRate),
                    openingValue: getOpeningValue(p),

                    purchaseBills: (p.purchaseBills || []).map(bill => ({
                        qty: number(bill.qty),
                        rate: number(bill.rate),
                        value: number(bill.qty) * number(bill.rate)
                    })),

                    purchaseQty: getPurchaseQty(p),
                    purchaseValue: getPurchaseValue(p),

                    availableQty: getAvailableQty(p),

                    totalStockValue: getTotalStockValue(p),

                    averageRate: getAverageRate(p),

                    closingQty: number(p.closingQty),
                    closingValue: getClosingValue(p)
                }));

                records.push(...newRecords);

                if (!saveRecordsToStorage()) {
                    records.splice(-newRecords.length);
                    return;
                }

                alert("Closing Value saved successfully!");

                renderRecords();
                updateSummary();

                products = [createProduct()];

                showStep(1);
            }
        );
    }
        /* =====================================
       LOCAL STORAGE
    ===================================== */

    function saveRecordsToStorage() {

        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(records)
            );

            return true;

        } catch (error) {

            alert("Unable to save Closing Value data.");

            return false;
        }
    }


    function loadRecords() {

        try {

            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

            records = Array.isArray(saved) ? saved : [];

        } catch (error) {

            records = [];
        }
    }


    /* =====================================
       SAVED RECORDS TABLE
       MONTH AND YEAR WISE FILTER
    ===================================== */

    function renderRecords() {

    const tbody = $("closingRecordsBody");

    if (!tbody) return;

    tbody.innerHTML = "";

    const visibleRecords = getCurrentPeriodRecords();

    if (visibleRecords.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align:center;">
                    No Closing Value records found.
                </td>
            </tr>
        `;

        setText("closingRecordCount", "0 Records");

        return;
    }

    visibleRecords.slice().reverse().forEach(record => {

        const recordIndex = records.indexOf(record);

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${escapeHTML(record.date)}</td>

            <td><strong>${escapeHTML(record.productName)}</strong></td>

            <td>${number(record.openingQty)}</td>

            <td>${number(record.purchaseQty)}</td>

            <td>${number(record.availableQty)}</td>

            <td>${number(record.closingQty)}</td>

            <td>${money(record.averageRate)}</td>

            <td><strong>${money(record.closingValue)}</strong></td>

            <td style="white-space:nowrap;">

                <button
                    type="button"
                    data-edit-record="${recordIndex}"
                    style="
                        background:#2563eb;
                        color:white;
                        border:0;
                        padding:7px 12px;
                        border-radius:5px;
                        margin:2px;
                        cursor:pointer;
                    ">
                    Edit
                </button>

                <button
                    type="button"
                    data-delete-record="${recordIndex}"
                    style="
                        background:#dc2626;
                        color:white;
                        border:0;
                        padding:7px 12px;
                        border-radius:5px;
                        margin:2px;
                        cursor:pointer;
                    ">
                    Delete
                </button>

            </td>
        `;

        tbody.appendChild(tr);
    });

    setText(
        "closingRecordCount",
        visibleRecords.length + " Records"
    );
}


/* =====================================
   EDIT AND DELETE SAVED RECORDS
===================================== */

const closingRecordsBody = $("closingRecordsBody");

if (closingRecordsBody) {

    closingRecordsBody.addEventListener("click", function(event) {

        /* EDIT RECORD */

        const editButton = event.target.closest("[data-edit-record]");

        if (editButton) {

            const index = Number(editButton.dataset.editRecord);

            const record = records[index];

            if (!record) return;

            const newQty = prompt(
                "Enter new Closing Quantity:",
                record.closingQty
            );

            if (newQty === null) return;

            if (newQty.trim() === "") {
                alert("Please enter Closing Quantity.");
                return;
            }

            const qty = Number(newQty);

            if (!Number.isFinite(qty) || qty < 0) {
                alert("Please enter a valid quantity.");
                return;
            }

            if (qty > number(record.availableQty)) {
                alert("Closing Qty cannot exceed Available Qty.");
                return;
            }

            const oldQty = record.closingQty;
            const oldValue = record.closingValue;

            record.closingQty = qty;

            record.closingValue =
                qty * number(record.averageRate);

            if (!saveRecordsToStorage()) {

                record.closingQty = oldQty;
                record.closingValue = oldValue;

                return;
            }

            renderRecords();
            updateSummary();

            alert("Closing record updated successfully!");

            return;
        }


        /* DELETE RECORD */

        const deleteButton = event.target.closest("[data-delete-record]");

        if (deleteButton) {

            const index = Number(deleteButton.dataset.deleteRecord);

            const record = records[index];

            if (!record) return;

            if (!confirm(
                "Are you sure you want to delete this Closing Value record?"
            )) {
                return;
            }

            const deletedRecord = records.splice(index, 1)[0];

            if (!saveRecordsToStorage()) {

                records.splice(index, 0, deletedRecord);

                return;
            }

            renderRecords();
            updateSummary();

            alert("Closing record deleted successfully!");
        }

    });
}

    /* =====================================
       SUMMARY CARDS
       SELECTED MONTH AND YEAR ONLY
    ===================================== */

    function updateSummary() {

        const periodRecords = getCurrentPeriodRecords();

        if (periodRecords.length === 0) {

            setText("closingTotalValue", money(0));
            setText("closingTotalQty", 0);
            setText("closingTotalProducts", 0);

            return;
        }

        const latestBatchId =
            periodRecords[periodRecords.length - 1].batchId;

        const latestRecords = periodRecords.filter(
            r => r.batchId === latestBatchId
        );

        const totalQty = latestRecords.reduce(
            (sum, r) => sum + number(r.closingQty),
            0
        );

        const totalValue = latestRecords.reduce(
            (sum, r) => sum + number(r.closingValue),
            0
        );

        setText("closingTotalValue", money(totalValue));
        setText("closingTotalQty", totalQty);
        setText("closingTotalProducts", latestRecords.length);
    }


    /* =====================================
       REFRESH SELECTED MONTH AND YEAR
    ===================================== */

    function refreshClosingValuePeriod() {

        renderRecords();

        updateSummary();

        if (currentStep === 1) {
            renderOpening();
        }

        if (currentStep === 2) {
            renderPurchase();
        }

        if (currentStep === 3) {
            renderAvailable();
        }

        if (currentStep === 4) {
            renderAverage();
        }

        if (currentStep === 5) {
            renderClosingEntry();
        }

        if (currentStep === 6) {
            renderFinalClosing();
        }
    }

    window.refreshClosingValuePeriod = refreshClosingValuePeriod;


    /* =====================================
       MONTH AND YEAR CHANGE EVENTS
    ===================================== */

    if ($("moneyMonth")) {
        $("moneyMonth").addEventListener(
            "change",
            refreshClosingValuePeriod
        );
    }

    if ($("moneyYear")) {
        $("moneyYear").addEventListener(
            "change",
            refreshClosingValuePeriod
        );
    }


    /* =====================================
       INITIALIZE
    ===================================== */

    function initializeClosingValue() {

        products = [createProduct()];

        loadRecords();

        renderRecords();

        updateSummary();

        showStep(1);
    }


    /* =====================================
       DOM READY
    ===================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeClosingValue
        );

    } else {

        initializeClosingValue();
    }

})();


/* =========================================================
   14. NET PROFIT MANAGEMENT
   MONTHLY AUTO FILL + MANUAL EDIT + SAVE
========================================================= */


/* ---------- GET MONTHLY CLOSING VALUE ---------- */

function getClosingValueForProfit(period) {
    try {
        const records = JSON.parse(
            localStorage.getItem("shopClosingValueRecords") || "[]"
        );

        const key = getPeriodKey(period.year, period.month);

        const filtered = records.filter(record => {
            if (record.period) {
                return record.period === key;
            }

            return (
                Number(record.year) === Number(period.year) &&
                getMonthName(record.month) === getMonthName(period.month)
            );
        });

        if (!filtered.length) return 0;

        // Latest saved batch
        const latestBatch = filtered[filtered.length - 1].batchId;

        return filtered
            .filter(record => record.batchId === latestBatch)
            .reduce((sum, record) =>
                sum + number(record.closingValue), 0);

    } catch (error) {
        console.error("Closing Value Error:", error);
        return 0;
    }
}


/* ---------- OPEN NET PROFIT FORM ---------- */

function openNetProfitForm() {

    const form = $("netProfitForm");
    if (!form) return;

    form.style.display = "block";

    const period = getMoneyPeriod();

    const key = getPeriodKey(
        period.year,
        period.month
    );


    // MONTHLY SALES
    const sales = getMonthlySales(
        period.year,
        period.month
    ).reduce((sum, item) =>
        sum + number(item.total), 0);


    // MONTHLY PURCHASE
    const purchase = getMonthlyPurchaseValues(
        period.year,
        period.month
    ).reduce((sum, item) =>
        sum + number(item.amount ?? item.total), 0);


    // MONTHLY EXPENSE
    const expense = getMonthlyExpenses(
        period.year,
        period.month
    ).reduce((sum, item) =>
        sum + number(item.amount), 0);


    // MONTHLY OPENING VALUE
    const opening = typeof getMonthlyOpeningValue === "function"
        ? number(getMonthlyOpeningValue(period.year, period.month))
        : 0;


    // MONTHLY CLOSING VALUE
    const closing = getClosingValueForProfit(period);


    // ALREADY SAVED MONTHLY PROFIT
    const saved = profitHistoryList.find(item =>
        item.period === key ||
        (
            Number(item.year) === Number(period.year) &&
            getMonthName(item.month) === getMonthName(period.month)
        )
    );


    /*
       Saved manual values থাকলে সেগুলো দেখাবে।
       নতুন মাস হলে সেই মাসের অটো Value দেখাবে।
       Input সবসময় Editable থাকবে।
    */

    setValue(
        "profitSalesInput",
        (saved ? number(saved.sales) : sales).toFixed(2)
    );

    setValue(
        "profitOpeningInput",
        (saved ? number(saved.opening) : opening).toFixed(2)
    );

    setValue(
        "profitPurchaseInput",
        (saved ? number(saved.purchase) : purchase).toFixed(2)
    );

    setValue(
        "profitClosingInput",
        (saved ? number(saved.closing) : closing).toFixed(2)
    );

    setValue(
        "profitExpenseInput",
        (saved ? number(saved.expense) : expense).toFixed(2)
    );


    // SHOW SAVED RESULT
    if (saved) {

        calculatedProfit = number(saved.net);

        setText(
            "netProfitResult",
            money(saved.net)
        );

    } else {

        calculatedProfit = null;

        setText(
            "netProfitResult",
            money(0)
        );
    }
}


/* ---------- CALCULATE NET PROFIT ---------- */

function calculateNetProfit() {

    const sales = number($("profitSalesInput")?.value);
    const opening = number($("profitOpeningInput")?.value);
    const purchase = number($("profitPurchaseInput")?.value);
    const closing = number($("profitClosingInput")?.value);
    const expense = number($("profitExpenseInput")?.value);


    if (
        $("profitOpeningInput")?.value === "" ||
        $("profitClosingInput")?.value === ""
    ) {
        alert("Please enter Opening Stock and Closing Stock.");
        return null;
    }


    // ORIGINAL FORMULA - UNCHANGED
    calculatedProfit =
        sales - opening + purchase - closing - expense;


    setText(
        "netProfitResult",
        money(calculatedProfit)
    );

    return calculatedProfit;
}


/* ---------- SAVE NET PROFIT ---------- */

function saveNetProfit() {

    const period = getMoneyPeriod();

    if (
        $("profitOpeningInput")?.value === "" ||
        $("profitClosingInput")?.value === ""
    ) {
        return alert(
            "Please enter Opening Stock and Closing Stock."
        );
    }


    const net = calculateNetProfit();

    if (net === null) return;


    const sales = number($("profitSalesInput")?.value);
    const opening = number($("profitOpeningInput")?.value);
    const purchase = number($("profitPurchaseInput")?.value);
    const closing = number($("profitClosingInput")?.value);
    const expense = number($("profitExpenseInput")?.value);


    const key = getPeriodKey(
        period.year,
        period.month
    );


    const existing = profitHistoryList.find(item =>
        item.period === key ||
        (
            Number(item.year) === Number(period.year) &&
            getMonthName(item.month) === getMonthName(period.month)
        )
    );


    const record = {

        id: existing?.id || uid(),

        period: key,

        year: period.year,

        month: period.month,

        sales,

        opening,

        purchase,

        closing,

        expense,

        net
    };


    if (existing) {

        Object.assign(existing, record);

    } else {

        profitHistoryList.push(record);
    }


    saveProfitHistory();

    renderNetProfitSection();

    renderMoneyDashboard();


    alert("Net profit saved successfully.");
}


/* ---------- DELETE NET PROFIT ---------- */

function deleteNetProfit(id) {

    if (!confirm("Delete this net profit record?")) {
        return;
    }


    profitHistoryList = profitHistoryList.filter(
        item => item.id !== id
    );


    saveProfitHistory();

    renderNetProfitSection();

    renderMoneyDashboard();
}


/* ---------- RENDER NET PROFIT HISTORY WITH ACTIONS ---------- */

function renderNetProfitSection() {

    const period = getMoneyPeriod();

    const key = getPeriodKey(
        period.year,
        period.month
    );

    const currentRecord = profitHistoryList.find(item =>
        item.period === key ||
        (
            Number(item.year) === Number(period.year) &&
            getMonthName(item.month) === getMonthName(period.month)
        )
    );

    setText(
        "totalNetProfitValue",
        currentRecord
            ? money(currentRecord.net)
            : money(0)
    );

    const tbody = $("netProfitHistoryList");

    if (!tbody) return;

    const records = profitHistoryList
        .filter(item =>
            Number(item.year) === Number(period.year)
        )
        .sort((a, b) =>
            b.period.localeCompare(a.period)
        );

    tbody.innerHTML = records.length

        ? records.map(item => `
            <tr>
                <td>${escapeHTML(item.month)} ${item.year}</td>
                <td>${money(item.sales)}</td>
                <td>${money(item.opening)}</td>
                <td>${money(item.purchase)}</td>
                <td>${money(item.closing)}</td>
                <td>${money(item.expense)}</td>
                <td><strong>${money(item.net)}</strong></td>

                <td>
                    <button
                        type="button"
                        class="edit-btn"
                        onclick="editNetProfit('${item.id}')">
                        Edit
                    </button>

                    <button
                        type="button"
                        class="delete-btn"
                        onclick="deleteNetProfit('${item.id}')">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")

        : `
            <tr>
                <td colspan="8" class="empty">
                    No net profit records yet.
                </td>
            </tr>
        `;
}


/* ---------- EDIT NET PROFIT ---------- */

function editNetProfit(id) {

    const record = profitHistoryList.find(
        item => String(item.id) === String(id)
    );

    if (!record) {
        alert("Net profit record not found.");
        return;
    }

    // Select the record's month and year
    const monthInput = $("moneyMonth");
    const yearInput = $("moneyYear");

    if (monthInput) {
        monthInput.value = record.month;
    }

    if (yearInput) {
        yearInput.value = record.year;
    }

    // Open the form
    openNetProfitForm();

    // Load saved values
    setValue("profitSalesInput", number(record.sales).toFixed(2));
    setValue("profitOpeningInput", number(record.opening).toFixed(2));
    setValue("profitPurchaseInput", number(record.purchase).toFixed(2));
    setValue("profitClosingInput", number(record.closing).toFixed(2));
    setValue("profitExpenseInput", number(record.expense).toFixed(2));

    calculatedProfit = number(record.net);

    setText(
        "netProfitResult",
        money(record.net)
    );

    // Scroll to form
    $("netProfitForm")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

/* =========================================================
   15. MONEY DASHBOARD
   MONTHLY DATA
========================================================= */

function renderMoneyDashboard() {

    const period = getMoneyPeriod();


    // MONTHLY EXPENSE
    const expenses = getMonthlyExpenses(
        period.year,
        period.month
    ).reduce((sum, item) =>
        sum + number(item.amount), 0);


    // MONTHLY SALES
    const sales = getMonthlySales(
        period.year,
        period.month
    ).reduce((sum, item) =>
        sum + number(item.total), 0);


    // MONTHLY PURCHASE
    const purchases = getMonthlyPurchaseValues(
        period.year,
        period.month
    ).reduce((sum, item) =>
        sum + number(item.amount ?? item.total), 0);


    // MONTHLY OPENING VALUE
    const opening = typeof getMonthlyOpeningValue === "function"
        ? number(getMonthlyOpeningValue(period.year, period.month))
        : 0;


    // MONTHLY CLOSING VALUE
    const closing = getClosingValueForProfit(period);


    // MONTHLY NET PROFIT
    const key = getPeriodKey(
        period.year,
        period.month
    );

    const profitRecord = profitHistoryList.find(item =>
        item.period === key ||
        (
            Number(item.year) === Number(period.year) &&
            getMonthName(item.month) === getMonthName(period.month)
        )
    );


    // UPDATE DASHBOARD
    setText("dashExpVal", money(expenses));

    setText("dashSalesVal", money(sales));

    setText("dashOpVal", money(opening));

    setText("dashPurVal", money(purchases));

    setText("dashClsVal", money(closing));


    setText(
        "dashNetProfitVal",
        profitRecord
            ? money(profitRecord.net)
            : money(0)
    );


    setText(
        "dashProfitSub",
        profitRecord
            ? "Saved monthly net profit"
            : "No net profit calculation saved"
    );


    // UPDATE CHART
    renderMoneyChart(
        expenses,
        sales,
        purchases
    );
}


/* ---------- MONEY CHART ---------- */

function renderMoneyChart(expenses, sales, purchases) {

    const canvas = $("moneyChart");

    if (!canvas || typeof Chart === "undefined") {
        return;
    }


    if (moneyChartInstance) {
        moneyChartInstance.destroy();
    }


    moneyChartInstance = new Chart(canvas, {

        type: "bar",

        data: {

            labels: [
                "Expense",
                "Sales",
                "Purchase Value"
            ],

            datasets: [{

                label: "Amount",

                data: [
                    expenses,
                    sales,
                    purchases
                ],

                borderWidth: 1
            }]
        },


        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: false
                }
            },

            scales: {

                y: {
                    beginAtZero: true
                }
            }
        }
    });
}


/* ---------- RENDER ALL MONEY DATA ---------- */

function renderMoneyData() {

    renderMoneyDashboard();

    renderExpenseSection();

    renderSalesSection();

    renderPurchaseValueSection();

    renderNetProfitSection();


    // Month/Year বদলালে Net Profit form খোলা থাকলে
    // নতুন মাসের তথ্যও সঙ্গে সঙ্গে Auto Fill হবে।
    const form = $("netProfitForm");

    if (form && form.style.display !== "none") {
        openNetProfitForm();
    }
}

/* =========================================================
   16. LIVE SALES ROW CALCULATION
========================================================= */

function setupSalesLiveCalculation() {
    for (let day = 1; day <= 30; day++) {
        addListener(`salesWholesale${day}`, "input", () => {
            updateSalesRowTotal(day);
        });

        addListener(`salesRetail${day}`, "input", () => {
            updateSalesRowTotal(day);
        });
    }
}


/* =========================================================
   17. INITIALIZATION
========================================================= */

function initializeApp() {
    const now = new Date();

    selectedStockYear = now.getFullYear();
    selectedStockMonth = MONTHS[now.getMonth()];

    selectedMoneyYear = now.getFullYear();
    selectedMoneyMonth = MONTHS[now.getMonth()];

    if ($("masterYear")) {
        $("masterYear").value = String(selectedStockYear);
    }

    if ($("masterMonth")) {
        $("masterMonth").value = selectedStockMonth;
    }

    if ($("moneyYear")) {
        $("moneyYear").value = String(selectedMoneyYear);
    }

    if ($("moneyMonth")) {
        $("moneyMonth").value = String(now.getMonth());
    }

    if ($("purDate")) {
        $("purDate").value = todayString();
    }

    // The initial Purchase Value HTML row is removed.
    // The list starts empty unless saved records exist.
    const purchaseBody = $("purchaseValueList");

    if (purchaseBody) {
        purchaseBody.innerHTML = "";
    }

    purchaseValueRowCounter = 0;

    refreshProductDropdowns();

    renderProductTable();
    updateProductDashboard();

    applyMasterPeriod();
    applyMoneyPeriod();

    setupSalesLiveCalculation();

    if ($("workspaceScreen")) {
        $("workspaceScreen").style.display = "none";
    }

    if ($("homeScreen")) {
        $("homeScreen").style.display = "flex";
    }
}

initializeApp();


/* =========================================================
   MONEY EXCEL EXPORT SYSTEM
   MONTH + YEAR BASED
   DESIGNED COVER + DASHBOARD + ANALYSIS
   EXISTING DATA STORAGE PRESERVED
========================================================= */

(function () {
    "use strict";

    const MONEY_EXPORT_CLOSING_KEY = "shopClosingValueRecords";

    let moneyExcelLibraryLoading = null;

    /* -----------------------------------------
       LOAD EXCEL LIBRARY
    ----------------------------------------- */

    function loadMoneyExcelLibrary() {

        if (window.XLSX) {
            return Promise.resolve(window.XLSX);
        }

        if (moneyExcelLibraryLoading) {
            return moneyExcelLibraryLoading;
        }

        moneyExcelLibraryLoading = new Promise((resolve, reject) => {

            const script = document.createElement("script");

            script.src =
                "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";

            script.onload = () => {
                if (window.XLSX) {
                    resolve(window.XLSX);
                } else {
                    reject(new Error("Excel library could not load."));
                }
            };

            script.onerror = () => {
                reject(new Error("Unable to load Excel library."));
            };

            document.head.appendChild(script);
        });

        return moneyExcelLibraryLoading;
    }


    /* -----------------------------------------
       COMMON HELPERS
    ----------------------------------------- */

    function exportNumber(value) {
        const n = Number(value);
        return Number.isFinite(n) ? n : 0;
    }

    function exportMoneyPeriod() {

        const period = getMoneyPeriod();

        return {
            year: Number(period.year),
            month: getMonthName(period.month)
        };
    }

    function exportPeriodMatch(record, period) {

        if (!record) return false;

        const key = getPeriodKey(period.year, period.month);

        if (record.period) {
            return record.period === key;
        }

        if (record.year != null && record.month != null) {

            return (
                Number(record.year) === period.year &&
                getMonthName(record.month) === period.month
            );
        }

        return (
            typeof record.date === "string" &&
            dateBelongsToPeriod(
                record.date,
                period.year,
                period.month
            )
        );
    }

    function exportLocalStorage(key) {

        try {
            const data = JSON.parse(
                localStorage.getItem(key) || "[]"
            );

            return Array.isArray(data) ? data : [];

        } catch (error) {
            console.error("Export storage error:", key, error);
            return [];
        }
    }

    function exportArray(variableName) {

        try {

            const value = window[variableName];

            return Array.isArray(value) ? value : [];

        } catch (error) {
            return [];
        }
    }

    function exportFiltered(records, period) {

        return records.filter(record =>
            exportPeriodMatch(record, period)
        );
    }

    function exportSum(records, callback) {

        return records.reduce(
            (total, item) => total + exportNumber(callback(item)),
            0
        );
    }

    function exportDate(record) {
        return record?.date || "";
    }


    /* -----------------------------------------
       GET MONTHLY MONEY DATA
    ----------------------------------------- */

    function getMoneyExcelData() {

        const period = exportMoneyPeriod();

        const expenses = exportFiltered(
            exportArray("expenseList"),
            period
        );

        const sales = exportFiltered(
            exportArray("salesList"),
            period
        );

        const purchases = exportFiltered(
            exportArray("purchaseValueList"),
            period
        );

        const opening = exportFiltered(
            exportArray("savedOpeningProducts"),
            period
        );

        const closing = exportFiltered(
            exportLocalStorage(MONEY_EXPORT_CLOSING_KEY),
            period
        );

        const profits = exportFiltered(
            exportArray("profitHistoryList"),
            period
        );

        // App dashboard-এর মতো latest closing batch
        let latestClosing = [];

        if (closing.length) {

            const latestBatchId =
                closing[closing.length - 1].batchId;

            latestClosing = closing.filter(
                item => item.batchId === latestBatchId
            );
        }

        const expenseTotal = exportSum(
            expenses,
            item => item.amount
        );

        const salesTotal = exportSum(
            sales,
            item => item.total
        );

        const purchaseTotal = exportSum(
            purchases,
            item => item.amount ?? item.total
        );

        const openingTotal = exportSum(
            opening,
            item => item.totalOpeningValue
        );

        const closingTotal = exportSum(
            latestClosing,
            item => item.closingValue
        );

        const profitRecord = profits.length
            ? profits[profits.length - 1]
            : null;

        return {
            period,
            expenses,
            sales,
            purchases,
            opening,
            closing,
            latestClosing,
            profits,

            totals: {
                expense: expenseTotal,
                sales: salesTotal,
                purchase: purchaseTotal,
                opening: openingTotal,
                closing: closingTotal,
                netProfit: profitRecord
                    ? exportNumber(profitRecord.net)
                    : 0
            },

            profitRecord
        };
    }


    /* -----------------------------------------
       EXCEL STYLE SETTINGS
    ----------------------------------------- */

    function moneyExcelStyle() {

        return {
            title: {
                font: {
                    bold: true,
                    color: { rgb: "FFFFFF" },
                    sz: 20
                },
                fill: {
                    patternType: "solid",
                    fgColor: { rgb: "142D4E" }
                },
                alignment: {
                    horizontal: "center",
                    vertical: "center"
                }
            },

            subtitle: {
                font: {
                    bold: true,
                    color: { rgb: "FFFFFF" },
                    sz: 11
                },
                fill: {
                    patternType: "solid",
                    fgColor: { rgb: "167C70" }
                },
                alignment: {
                    horizontal: "center",
                    vertical: "center"
                }
            },

            header: {
                font: {
                    bold: true,
                    color: { rgb: "FFFFFF" }
                },
                fill: {
                    patternType: "solid",
                    fgColor: { rgb: "203C5B" }
                },
                alignment: {
                    horizontal: "center",
                    vertical: "center",
                    wrapText: true
                },
                border: {
                    bottom: {
                        style: "thin",
                        color: { rgb: "142D4E" }
                    }
                }
            },

            section: {
                font: {
                    bold: true,
                    color: { rgb: "142D4E" },
                    sz: 12
                },
                fill: {
                    patternType: "solid",
                    fgColor: { rgb: "DCEFEA" }
                }
            },

            total: {
                font: {
                    bold: true,
                    color: { rgb: "FFFFFF" }
                },
                fill: {
                    patternType: "solid",
                    fgColor: { rgb: "167C70" }
                }
            },

            normal: {
                font: {
                    color: { rgb: "263445" }
                },
                alignment: {
                    vertical: "center"
                }
            }
        };
    }


    /* -----------------------------------------
       CREATE STYLED WORKSHEET
    ----------------------------------------- */

    function createMoneySheet(
        XLSX,
        workbook,
        sheetName,
        title,
        subtitle,
        headers,
        rows,
        widths
    ) {

        const style = moneyExcelStyle();

        const data = [
            [title],
            [subtitle],
            [],
            headers,
            ...rows
        ];

        const worksheet = XLSX.utils.aoa_to_sheet(data);

        const lastColumn = Math.max(headers.length - 1, 0);

        worksheet["!merges"] = [
            {
                s: { r: 0, c: 0 },
                e: { r: 0, c: lastColumn }
            },
            {
                s: { r: 1, c: 0 },
                e: { r: 1, c: lastColumn }
            }
        ];

        worksheet["!cols"] = widths.map(width => ({
            wch: width
        }));

        worksheet["!rows"] = [
            { hpt: 34 },
            { hpt: 23 },
            { hpt: 8 },
            { hpt: 26 }
        ];

        const range = XLSX.utils.decode_range(
            worksheet["!ref"]
        );

        for (let row = range.s.r; row <= range.e.r; row++) {

            for (
                let column = range.s.c;
                column <= range.e.c;
                column++
            ) {

                const cellAddress = XLSX.utils.encode_cell({
                    r: row,
                    c: column
                });

                const cell = worksheet[cellAddress];

                if (!cell) continue;

                if (row === 0) {
                    cell.s = style.title;
                } else if (row === 1) {
                    cell.s = style.subtitle;
                } else if (row === 3) {
                    cell.s = style.header;
                } else {
                    cell.s = style.normal;
                }

                if (row >= 4 && typeof cell.v === "number") {
                    cell.z = '#,##0.00;[Red]-#,##0.00';
                }
            }
        }

        if (rows.length > 0) {

            worksheet["!autofilter"] = {
                ref: XLSX.utils.encode_range({
                    s: { r: 3, c: 0 },
                    e: {
                        r: 3 + rows.length,
                        c: lastColumn
                    }
                })
            };
        }

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            sheetName
        );

        return worksheet;
    }


    /* -----------------------------------------
       COVER PAGE
    ----------------------------------------- */

    function createMoneyCover(XLSX, workbook, data) {

        const period =
            `${data.period.month} ${data.period.year}`;

        const rows = [
            ["SMART BUSINESS MANAGER"],
            ["MONTHLY FINANCIAL REPORT"],
            [period],
            [],
            ["REPORT INFORMATION", "DETAILS"],
            ["Report Type", "Monthly Money Report"],
            ["Reporting Month", data.period.month],
            ["Reporting Year", data.period.year],
            ["Generated On", new Date().toLocaleDateString("en-IN")],
            [],
            ["FINANCIAL HIGHLIGHTS", "AMOUNT (₹)"],
            ["Total Sales", data.totals.sales],
            ["Total Expenses", data.totals.expense],
            ["Purchase Value", data.totals.purchase],
            ["Opening Stock Value", data.totals.opening],
            ["Closing Stock Value", data.totals.closing],
            ["Net Profit", data.totals.netProfit],
            [],
            ["WORKBOOK CONTENTS"],
            ["01", "Dashboard & Analysis"],
            ["02", "Expense Report"],
            ["03", "Sales Report"],
            ["04", "Opening Stock"],
            ["05", "Opening Bill Details"],
            ["06", "Purchase Value"],
            ["07", "Closing Stock"],
            ["08", "Net Profit Report"]
        ];

        const worksheet = XLSX.utils.aoa_to_sheet(rows);

        worksheet["!cols"] = [
            { wch: 32 },
            { wch: 35 }
        ];

        worksheet["!rows"] = rows.map((row, index) => ({
            hpt: [0, 1, 2].includes(index) ? 30 : 22
        }));

        worksheet["!merges"] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
            { s: { r: 2, c: 0 }, e: { r: 2, c: 1 } }
        ];

        const style = moneyExcelStyle();

        const range = XLSX.utils.decode_range(worksheet["!ref"]);

        for (let row = range.s.r; row <= range.e.r; row++) {

            for (let column = range.s.c; column <= range.e.c; column++) {

                const address = XLSX.utils.encode_cell({
                    r: row,
                    c: column
                });

                const cell = worksheet[address];

                if (!cell) continue;

                cell.s = style.normal;

                if (row === 0) {
                    cell.s = style.title;
                }

                if (row === 1 || row === 2) {
                    cell.s = style.subtitle;
                }

                if ([4, 10, 18].includes(row)) {
                    cell.s = style.header;
                }

                if ([11, 12, 13, 14, 15, 16].includes(row) && column === 1) {
                    cell.z = '₹#,##0.00';
                    cell.s = style.total;
                }
            }
        }

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Cover Page"
        );
    }


    /* -----------------------------------------
       DASHBOARD + ANALYSIS
    ----------------------------------------- */

    function createMoneyDashboard(XLSX, workbook, data) {

        const t = data.totals;

        const rows = [
            ["FINANCIAL PERFORMANCE", "AMOUNT (₹)", "ANALYSIS"],
            ["Total Sales", t.sales, "Monthly sales collection"],
            ["Total Expenses", t.expense, "Monthly operating expenses"],
            ["Purchase Value", t.purchase, "Company-wise purchase value"],
            ["Opening Stock", t.opening, "Opening stock valuation"],
            ["Closing Stock", t.closing, "Latest saved closing stock batch"],
            ["Net Profit", t.netProfit, "Saved monthly net profit"],

            [],
            ["PERFORMANCE INDICATORS", "VALUE"],
            ["Expense to Sales Ratio",
                t.sales > 0 ? t.expense / t.sales : 0],
            ["Purchase to Sales Ratio",
                t.sales > 0 ? t.purchase / t.sales : 0],
            ["Net Profit Margin",
                t.sales > 0 ? t.netProfit / t.sales : 0],

            [],
            ["REPORT STATUS", "DETAILS"],
            ["Selected Month", data.period.month],
            ["Selected Year", data.period.year],
            ["Expense Entries", data.expenses.length],
            ["Sales Entries", data.sales.length],
            ["Purchase Entries", data.purchases.length],
            ["Opening Products", data.opening.length],
            ["Closing Product Records", data.closing.length]
        ];

        const worksheet = XLSX.utils.aoa_to_sheet([
            ["MONEY DASHBOARD & ANALYSIS"],
            [`${data.period.month} ${data.period.year} | SMART BUSINESS MANAGER`],
            [],
            ...rows
        ]);

        worksheet["!cols"] = [
            { wch: 31 },
            { wch: 21 },
            { wch: 39 }
        ];

        worksheet["!merges"] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } }
        ];

        const style = moneyExcelStyle();

        const range = XLSX.utils.decode_range(worksheet["!ref"]);

        for (let row = range.s.r; row <= range.e.r; row++) {

            for (let column = range.s.c; column <= range.e.c; column++) {

                const address = XLSX.utils.encode_cell({
                    r: row,
                    c: column
                });

                const cell = worksheet[address];

                if (!cell) continue;

                cell.s = style.normal;

                if (row === 0) cell.s = style.title;
                if (row === 1) cell.s = style.subtitle;

                if ([3, 11, 16].includes(row)) {
                    cell.s = style.header;
                }

                if (row >= 4 && row <= 9 && column === 1) {
                    cell.z = '₹#,##0.00';
                }

                if ([10, 11, 12].includes(row) && column === 1) {
                    cell.z = "0.00%";
                }
            }
        }

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Dashboard"
        );
    }


    /* -----------------------------------------
       BUILD ALL DETAIL SHEETS
    ----------------------------------------- */

    function buildMoneyExcelWorkbook(XLSX, data) {

        const workbook = XLSX.utils.book_new();

        createMoneyCover(XLSX, workbook, data);

        createMoneyDashboard(XLSX, workbook, data);


        // EXPENSE REPORT
        createMoneySheet(
            XLSX,
            workbook,
            "Expenses",
            "MONTHLY EXPENSE REPORT",
            `${data.period.month} ${data.period.year}`,
            ["Date", "Amount (₹)"],
            data.expenses.map(item => [
                exportDate(item),
                exportNumber(item.amount)
            ]),
            [20, 20]
        );


        // SALES REPORT
        createMoneySheet(
            XLSX,
            workbook,
            "Sales",
            "MONTHLY SALES REPORT",
            `${data.period.month} ${data.period.year}`,
            ["Date", "Wholesale (₹)", "Retail (₹)", "Total (₹)"],
            data.sales.map(item => [
                exportDate(item),
                exportNumber(item.wholesale),
                exportNumber(item.retail),
                exportNumber(item.total)
            ]),
            [18, 20, 20, 20]
        );


        // OPENING STOCK
        createMoneySheet(
            XLSX,
            workbook,
            "Opening Stock",
            "OPENING STOCK REPORT",
            `${data.period.month} ${data.period.year}`,
            [
                "Product Name",
                "Opening Qty",
                "Total Qty",
                "Average Rate",
                "Opening Value (₹)"
            ],
            data.opening.map(item => [
                item.name || "",
                exportNumber(item.openingQty),
                exportNumber(item.totalOpeningQty),
                exportNumber(item.averageRate),
                exportNumber(item.totalOpeningValue)
            ]),
            [30, 16, 16, 18, 22]
        );


        // OPENING BILL DETAILS
        const openingBills = [];

        data.opening.forEach(product => {

            (product.bills || []).forEach(bill => {

                openingBills.push([
                    product.name || "",
                    exportNumber(bill.qty),
                    exportNumber(bill.rate),
                    exportNumber(bill.qty) * exportNumber(bill.rate)
                ]);
            });
        });

        createMoneySheet(
            XLSX,
            workbook,
            "Opening Bill Details",
            "OPENING STOCK BILL DETAILS",
            `${data.period.month} ${data.period.year}`,
            ["Product Name", "Bill Qty", "Bill Rate (₹)", "Bill Value (₹)"],
            openingBills,
            [30, 16, 18, 20]
        );


        // PURCHASE VALUE
        createMoneySheet(
            XLSX,
            workbook,
            "Purchase Value",
            "COMPANY-WISE PURCHASE VALUE",
            `${data.period.month} ${data.period.year}`,
            ["Date", "Company", "Amount (₹)"],
            data.purchases.map(item => [
                exportDate(item),
                item.company || "",
                exportNumber(item.amount ?? item.total)
            ]),
            [18, 30, 22]
        );


        // CLOSING STOCK
        createMoneySheet(
            XLSX,
            workbook,
            "Closing Stock",
            "CLOSING STOCK REPORT",
            `${data.period.month} ${data.period.year}`,
            [
                "Date",
                "Product Name",
                "Opening Qty",
                "Purchase Qty",
                "Available Qty",
                "Closing Qty",
                "Average Rate",
                "Closing Value (₹)"
            ],
            data.closing.map(item => [
                exportDate(item),
                item.productName || "",
                exportNumber(item.openingQty),
                exportNumber(item.purchaseQty),
                exportNumber(item.availableQty),
                exportNumber(item.closingQty),
                exportNumber(item.averageRate),
                exportNumber(item.closingValue)
            ]),
            [17, 27, 15, 15, 16, 15, 17, 22]
        );


        // NET PROFIT
        createMoneySheet(
            XLSX,
            workbook,
            "Net Profit",
            "MONTHLY NET PROFIT REPORT",
            `${data.period.month} ${data.period.year}`,
            [
                "Month",
                "Year",
                "Sales (₹)",
                "Opening (₹)",
                "Purchase (₹)",
                "Closing (₹)",
                "Expense (₹)",
                "Net Profit (₹)"
            ],
            data.profits.map(item => [
                item.month || data.period.month,
                exportNumber(item.year || data.period.year),
                exportNumber(item.sales),
                exportNumber(item.opening),
                exportNumber(item.purchase),
                exportNumber(item.closing),
                exportNumber(item.expense),
                exportNumber(item.net)
            ]),
            [16, 12, 19, 19, 19, 19, 19, 21]
        );

        return workbook;
    }


    /* -----------------------------------------
       UPDATE EXPORT PANEL PERIOD
    ----------------------------------------- */

    function updateMoneyExportPeriod() {

        const period = exportMoneyPeriod();

        const label =
            `${period.month} ${period.year}`;

        const display = document.getElementById(
            "moneyExportPeriod"
        );

        if (display) {
            display.textContent = label;
        }
    }


    /* -----------------------------------------
       MAIN EXPORT BUTTON
    ----------------------------------------- */

    async function exportMoneyExcel() {

        const button = document.getElementById(
            "moneyExcelExportBtn"
        );

        const status = document.getElementById(
            "moneyExportStatus"
        );

        try {

            if (button) {
                button.disabled = true;
                button.textContent = "Preparing Excel...";
            }

            if (status) {
                status.textContent =
                    "Preparing selected month report...";
            }

            const XLSX = await loadMoneyExcelLibrary();

            const data = getMoneyExcelData();

            const workbook = buildMoneyExcelWorkbook(
                XLSX,
                data
            );

            const fileMonth = data.period.month
                .replace(/\s+/g, "_");

            const fileName =
                `Money_Report_${fileMonth}_${data.period.year}.xlsx`;

            XLSX.writeFile(workbook, fileName);

            if (status) {
                status.textContent =
                    `Successfully exported ${data.period.month} ${data.period.year} report.`;
            }

        } catch (error) {

            console.error("Money Excel Export Error:", error);

            if (status) {
                status.textContent =
                    "Export failed. Please check internet connection and try again.";
            }

            alert(
                "Excel export failed. Please check your internet connection and try again."
            );

        } finally {

            if (button) {
                button.disabled = false;
                button.innerHTML =
                    "<span>↓</span> Export Excel";
            }
        }
    }


    /* -----------------------------------------
       MAKE FUNCTION GLOBAL
    ----------------------------------------- */

    window.exportMoneyExcel = exportMoneyExcel;

    window.updateMoneyExportPeriod =
        updateMoneyExportPeriod;

    /* -----------------------------------------
       MONTH / YEAR CHANGE LISTENERS
    ----------------------------------------- */

    function setupMoneyExportPeriodEvents() {

        const month = document.getElementById("moneyMonth");
        const year = document.getElementById("moneyYear");

        if (month) {
            month.addEventListener(
                "change",
                updateMoneyExportPeriod
            );
        }

        if (year) {
            year.addEventListener(
                "change",
                updateMoneyExportPeriod
            );
        }

        updateMoneyExportPeriod();
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            setupMoneyExportPeriodEvents
        );

    } else {

        setupMoneyExportPeriodEvents();
    }

})();

/* =========================================================
   END OF SMART BUSINESS MANAGER
========================================================= */
