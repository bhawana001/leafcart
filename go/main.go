package main

import (
	"embed"
	"fmt"
	"html/template"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

//go:embed templates static
var files embed.FS

var (
	emailPattern    = regexp.MustCompile(`^\S+@\S+\.\S+$`)
	postcodePattern = regexp.MustCompile(`^\d{6}$`)
	categories      = []string{"Indoor", "Outdoor", "Herbs", "Accessories"}
	pages           = map[string]*template.Template{}
)

type server struct{ store *Store }

type view struct {
	Title string
	Email string
	Count int
	Error string
	Data  any
}

func money(cents int) string { return fmt.Sprintf("$%d.%02d", cents/100, cents%100) }

func (s *server) render(w http.ResponseWriter, r *http.Request, status int, page, title, errText string, data any) {
	session := s.session(w, r)
	v := view{Title: title, Email: s.store.Email(session.UserID), Error: errText, Data: data}
	for _, item := range s.store.Cart(session).Items {
		v.Count += item.Quantity
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	if err := pages[page].ExecuteTemplate(w, "layout", v); err != nil {
		log.Print(err)
	}
}

func (s *server) session(w http.ResponseWriter, r *http.Request) *Session {
	if cookie, err := r.Cookie("sid"); err == nil {
		if session := s.store.Session(cookie.Value); session != nil {
			return session
		}
	}
	id, session := s.store.NewSession()
	setCookie(w, id)
	r.AddCookie(&http.Cookie{Name: "sid", Value: id})
	return session
}

func setCookie(w http.ResponseWriter, id string) {
	http.SetCookie(w, &http.Cookie{Name: "sid", Value: id, Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode})
}

func (s *server) signIn(w http.ResponseWriter, r *http.Request, userID int) {
	session := s.session(w, r)
	setCookie(w, s.store.Renew(session, userID))
	next := r.URL.Query().Get("next")
	if next != "/checkout" && next != "/orders" {
		next = "/"
	}
	http.Redirect(w, r, next, http.StatusSeeOther)
}

func (s *server) requireLogin(next string, handler http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.session(w, r).UserID == 0 {
			http.Redirect(w, r, "/login?next="+next, http.StatusSeeOther)
			return
		}
		handler(w, r)
	}
}

func (s *server) shop(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	category := r.URL.Query().Get("category")
	var found []Product
	for _, p := range products {
		if strings.Contains(strings.ToLower(p.Name), strings.ToLower(q)) && (category == "" || p.Category == category) {
			found = append(found, p)
		}
	}
	var added string
	if id, err := strconv.Atoi(r.URL.Query().Get("added")); err == nil {
		if p := findProduct(id); p != nil {
			added = p.Name
		}
	}
	s.render(w, r, http.StatusOK, "shop", "Plants and pots", "", map[string]any{
		"Products": found, "Categories": categories, "Query": q, "Category": category, "Added": added,
	})
}

func (s *server) signupForm(w http.ResponseWriter, r *http.Request) {
	s.render(w, r, http.StatusOK, "account", "Sign up", "", "")
}

func (s *server) loginForm(w http.ResponseWriter, r *http.Request) {
	s.render(w, r, http.StatusOK, "account", "Log in", "", "")
}

func (s *server) signup(w http.ResponseWriter, r *http.Request) {
	email := strings.ToLower(strings.TrimSpace(r.FormValue("email")))
	password := r.FormValue("password")
	problem := ""
	switch {
	case !emailPattern.MatchString(email):
		problem = "Enter a valid email address."
	case len(password) < 8:
		problem = "Password must be at least 8 characters."
	}
	if problem == "" {
		if id := s.store.CreateUser(email, password); id != 0 {
			s.signIn(w, r, id)
			return
		}
		problem = "An account with this email already exists."
	}
	s.render(w, r, http.StatusBadRequest, "account", "Sign up", problem, email)
}

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	email := strings.ToLower(strings.TrimSpace(r.FormValue("email")))
	if id := s.store.CheckLogin(email, r.FormValue("password")); id != 0 {
		s.signIn(w, r, id)
		return
	}
	s.render(w, r, http.StatusUnauthorized, "account", "Log in", "Email or password is incorrect.", email)
}

func (s *server) logout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie("sid"); err == nil {
		s.store.DropSession(cookie.Value)
	}
	http.SetCookie(w, &http.Cookie{Name: "sid", Path: "/", MaxAge: -1})
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

func (s *server) cart(w http.ResponseWriter, r *http.Request) { s.showCart(w, r, http.StatusOK, "") }

func (s *server) showCart(w http.ResponseWriter, r *http.Request, status int, problem string) {
	s.render(w, r, status, "cart", "Your cart", problem, s.store.Cart(s.session(w, r)))
}

func (s *server) addToCart(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.FormValue("product"))
	if p := findProduct(id); p == nil || !p.InStock {
		s.showCart(w, r, http.StatusBadRequest, "This product is not available.")
		return
	}
	s.store.AddToCart(s.session(w, r), id)
	http.Redirect(w, r, "/?added="+strconv.Itoa(id), http.StatusSeeOther)
}

func (s *server) updateCart(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.PathValue("id"))
	quantity, err := strconv.Atoi(r.FormValue("quantity"))
	if err != nil || quantity < 1 || quantity > 20 {
		s.showCart(w, r, http.StatusBadRequest, "Quantity must be between 1 and 20.")
		return
	}
	s.store.SetQuantity(s.session(w, r), id, quantity)
	http.Redirect(w, r, "/cart", http.StatusSeeOther)
}

func (s *server) removeFromCart(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.PathValue("id"))
	s.store.SetQuantity(s.session(w, r), id, 0)
	http.Redirect(w, r, "/cart", http.StatusSeeOther)
}

func (s *server) applyPromo(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.FormValue("code")))
	if _, ok := promoCodes[code]; !ok {
		s.showCart(w, r, http.StatusBadRequest, "This promo code is not valid.")
		return
	}
	s.store.SetPromo(s.session(w, r), code)
	http.Redirect(w, r, "/cart", http.StatusSeeOther)
}

type checkoutData struct {
	Cart                              Cart
	Name, Address, Postcode, Delivery string
}

func (s *server) checkoutForm(w http.ResponseWriter, r *http.Request) {
	s.render(w, r, http.StatusOK, "checkout", "Checkout", "", checkoutData{Cart: s.store.Cart(s.session(w, r))})
}

func (s *server) checkout(w http.ResponseWriter, r *http.Request) {
	session := s.session(w, r)
	data := checkoutData{
		Cart:     s.store.Cart(session),
		Name:     strings.TrimSpace(r.FormValue("name")),
		Address:  strings.TrimSpace(r.FormValue("address")),
		Postcode: strings.TrimSpace(r.FormValue("postcode")),
		Delivery: r.FormValue("delivery_date"),
	}
	_, dateErr := time.Parse(time.DateOnly, data.Delivery)
	problem := ""
	switch {
	case len(data.Cart.Items) == 0:
		problem = "Your cart is empty."
	case data.Name == "" || data.Address == "":
		problem = "Enter your name and address."
	case !postcodePattern.MatchString(data.Postcode):
		problem = "Postcode must be 6 digits."
	case dateErr != nil || data.Delivery <= time.Now().Format(time.DateOnly):
		problem = "Delivery date must be tomorrow or later."
	}
	if problem != "" {
		s.render(w, r, http.StatusBadRequest, "checkout", "Checkout", problem, data)
		return
	}
	id := s.store.PlaceOrder(session, Order{
		Name: data.Name, Address: data.Address, Postcode: data.Postcode, DeliveryDate: data.Delivery,
	})
	http.Redirect(w, r, "/orders/"+strconv.Itoa(id), http.StatusSeeOther)
}

func (s *server) orders(w http.ResponseWriter, r *http.Request) {
	s.render(w, r, http.StatusOK, "orders", "My orders", "", s.store.Orders(s.session(w, r).UserID))
}

func (s *server) order(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.PathValue("id"))
	order, ok := s.store.Order(s.session(w, r).UserID, id)
	if !ok {
		http.NotFound(w, r)
		return
	}
	s.render(w, r, http.StatusOK, "order", fmt.Sprintf("Order #%d", id), "", order)
}

func (s *server) orderStatus(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.PathValue("id"))
	order, ok := s.store.Order(s.session(w, r).UserID, id)
	if !ok {
		http.NotFound(w, r)
		return
	}
	fmt.Fprint(w, order.Status())
}

func (s *server) cancelOrder(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.PathValue("id"))
	if !s.store.CancelOrder(s.session(w, r).UserID, id) {
		http.NotFound(w, r)
		return
	}
	http.Redirect(w, r, "/orders/"+strconv.Itoa(id), http.StatusSeeOther)
}

func main() {
	for _, page := range []string{"shop", "account", "cart", "checkout", "orders", "order"} {
		pages[page] = template.Must(template.New(page).Funcs(template.FuncMap{"money": money}).
			ParseFS(files, "templates/layout.html", "templates/"+page+".html"))
	}

	s := &server{store: NewStore()}
	mux := http.NewServeMux()
	mux.Handle("GET /static/", http.FileServerFS(files))
	mux.HandleFunc("GET /{$}", s.shop)
	mux.HandleFunc("GET /signup", s.signupForm)
	mux.HandleFunc("POST /signup", s.signup)
	mux.HandleFunc("GET /login", s.loginForm)
	mux.HandleFunc("POST /login", s.login)
	mux.HandleFunc("POST /logout", s.logout)
	mux.HandleFunc("GET /cart", s.cart)
	mux.HandleFunc("POST /cart", s.addToCart)
	mux.HandleFunc("POST /cart/promo", s.applyPromo)
	mux.HandleFunc("POST /cart/{id}/update", s.updateCart)
	mux.HandleFunc("POST /cart/{id}/remove", s.removeFromCart)
	mux.HandleFunc("GET /checkout", s.requireLogin("/checkout", s.checkoutForm))
	mux.HandleFunc("POST /checkout", s.requireLogin("/checkout", s.checkout))
	mux.HandleFunc("GET /orders", s.requireLogin("/orders", s.orders))
	mux.HandleFunc("GET /orders/{id}", s.requireLogin("/orders", s.order))
	mux.HandleFunc("GET /orders/{id}/status", s.requireLogin("/orders", s.orderStatus))
	mux.HandleFunc("POST /orders/{id}/cancel", s.requireLogin("/orders", s.cancelOrder))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("Leafcart is running at http://localhost:%s", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
