const express = require("express");
const path = require("path");
const session = require("express-session");

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.set("view engine", "ejs");

app.use(session({
  secret: "secret-key",
  resave: false,
  saveUninitialized: true
}));

app.use((req, res, next) => {
  res.locals.user = req.session.user;
  next();
});

/* ---------------- USERS ---------------- */
let users = [
  { id: 1, name: "Admin", email: "admin@example.com", password: "admin", is_admin: true },
  { id: 2, name: "User", email: "user@example.com", password: "user", is_admin: false }
];

/* ---------------- PRODUCTS ---------------- */
let products = [
  { id: 1, name: "Wireless Earbuds", description: "Bluetooth earbuds", price: 1999, stock: 50, image: "/images/earbuds.avif", category: "Earbuds" },
  { id: 2, name: "Smart Watch", description: "Fitness smartwatch", price: 3499, stock: 30, image: "/images/watch.avif", category: "Watches" },
  { id: 3, name: "Laptop Backpack", description: "Waterproof backpack", price: 1299, stock: 100, image: "/images/backpack.avif", category: "Backpacks" },
  { id: 4, name: "Gaming Mouse", description: "RGB gaming mouse", price: 899, stock: 75, image: "/images/mouse.avif", category: "Mouse" }
];

let orders = [];

/* ---------------- MIDDLEWARE ---------------- */
function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.is_admin) next();
  else res.status(403).send("Access denied. Admins only.");
}

/* ---------------- AUTH ---------------- */
app.get("/auth", (req, res) => res.render("auth"));

app.post("/register", (req, res) => {
  const { name, email, password } = req.body;
  users.push({ id: users.length + 1, name, email, password, is_admin: false });
  res.redirect("/auth");
});

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (user) {
    req.session.user = user;
    res.redirect(user.is_admin ? "/admin/dashboard" : "/products");
  } else {
    res.send("Invalid login");
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/");
});

/* ---------------- CUSTOMER ---------------- */
app.get("/", (req, res) =>
  res.render("index", { title: "Shop Manager", products: products.slice(0, 4) })
);

app.get("/products", (req, res) => {
  const { category, search, availability, minPrice, maxPrice } = req.query;
  let filteredProducts = products;

  if (category) filteredProducts = filteredProducts.filter(p => p.category === category);
  if (search) filteredProducts = filteredProducts.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  if (availability === "in") filteredProducts = filteredProducts.filter(p => p.stock > 0);
  if (availability === "out") filteredProducts = filteredProducts.filter(p => p.stock === 0);
  if (minPrice) filteredProducts = filteredProducts.filter(p => p.price >= parseInt(minPrice));
  if (maxPrice) filteredProducts = filteredProducts.filter(p => p.price <= parseInt(maxPrice));

  res.render("products", {
    products: filteredProducts,
    selectedCategory: category || "",
    searchQuery: search || "",
    availability: availability || "",
    minPrice: minPrice || "",
    maxPrice: maxPrice || ""
  });
});

app.get("/products/:id", (req, res) => {
  const product = products.find(p => p.id == req.params.id);
  if (!product) return res.send("Not found");

  const relatedProducts = products
    .filter(p => p.category === product.category && p.id != product.id)
    .slice(0, 3);

  res.render("product_detail", { product, relatedProducts });
});

app.post("/order", (req, res) => {
  if (!req.session.user) return res.redirect("/auth");

  const product = products.find(p => p.id == req.body.product_id);
  if (!product) return res.send("Not found");

  orders.push({
    id: orders.length + 1,
    user_id: req.session.user.id,
    product_name: product.name,
    image: product.image,
    quantity: parseInt(req.body.quantity),
    status: "pending"
  });

  res.redirect("/orders");
});

app.get("/orders", (req, res) => {
  if (!req.session.user) return res.redirect("/auth");
  res.render("orders", { orders: orders.filter(o => o.user_id === req.session.user.id) });
});

/* ---------------- ADMIN ---------------- */
app.get("/admin/dashboard", requireAdmin, (req, res) =>
  res.render("admin_dashboard", { user: req.session.user, products, orders, users })
);

// Edit product form
app.get("/admin/products/:id/edit", requireAdmin, (req, res) => {
  const product = products.find(p => p.id == req.params.id);
  if (!product) return res.send("Product not found");
  res.render("edit_product", { product });
});

// Update product
app.post("/admin/products/:id/update", requireAdmin, (req, res) => {
  const index = products.findIndex(p => p.id == req.params.id);
  if (index === -1) return res.send("Product not found");

  products[index] = {
    id: parseInt(req.params.id),
    name: req.body.name,
    description: req.body.description,
    price: parseInt(req.body.price),
    stock: parseInt(req.body.stock),
    image: req.body.image,
    category: req.body.category
  };

  res.redirect("/admin/dashboard");
});

// Delete product
app.post("/admin/products/:id/delete", requireAdmin, (req, res) => {
  products = products.filter(p => p.id != req.params.id);
  res.redirect("/admin/dashboard");
});

// Delete order
app.post("/admin/orders/:id/delete", requireAdmin, (req, res) => {
  orders = orders.filter(o => o.id != req.params.id);
  res.redirect("/admin/dashboard");
});

// Delete user
app.post("/admin/users/:id/delete", requireAdmin, (req, res) => {
  users = users.filter(u => u.id != req.params.id);
  res.redirect("/admin/dashboard");
});

/* ---------------- SERVER ---------------- */
const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));