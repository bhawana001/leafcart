package main

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"slices"
	"sync"
	"time"
)

const confirmAfter = 5 * time.Second

var promoCodes = map[string]int{"WELCOME10": 10}

type Product struct {
	ID       int
	Name     string
	Category string
	Price    int
	InStock  bool
}

var products = []Product{
	{1, "Monstera Deliciosa", "Indoor", 3400, true},
	{2, "Snake Plant", "Indoor", 2200, true},
	{3, "Golden Pothos", "Indoor", 1450, true},
	{4, "Lavender", "Outdoor", 950, true},
	{5, "Olive Tree", "Outdoor", 5800, false},
	{6, "Rosemary", "Herbs", 650, true},
	{7, "Basil", "Herbs", 425, true},
	{8, "Terracotta Pot", "Accessories", 1200, true},
}

func findProduct(id int) *Product {
	for i := range products {
		if products[i].ID == id {
			return &products[i]
		}
	}
	return nil
}

type User struct {
	ID    int
	Email string
	Salt  []byte
	Hash  []byte
}

type CartItem struct {
	Product  Product
	Quantity int
}

func (i CartItem) Total() int { return i.Product.Price * i.Quantity }

type Session struct {
	UserID int
	items  []CartItem
	promo  string
}

type Cart struct {
	Items    []CartItem
	Subtotal int
	Promo    string
	Discount int
	Total    int
}

type Order struct {
	ID           int
	UserID       int
	Items        []CartItem
	Discount     int
	Total        int
	Name         string
	Address      string
	Postcode     string
	DeliveryDate string
	PlacedAt     time.Time
	Cancelled    bool
}

func (o Order) Status() string {
	switch {
	case o.Cancelled:
		return "Cancelled"
	case time.Since(o.PlacedAt) < confirmAfter:
		return "Processing"
	default:
		return "Confirmed"
	}
}

// Store keeps all data in memory.
type Store struct {
	mu       sync.Mutex
	users    []User
	sessions map[string]*Session
	orders   []Order
}

func NewStore() *Store {
	s := &Store{sessions: map[string]*Session{}}
	s.CreateUser("demo@leafcart.example", "greenhouse")
	return s
}

func hashPassword(password string, salt []byte) []byte {
	key, err := pbkdf2.Key(sha256.New, password, salt, 600_000, 32)
	if err != nil {
		panic(err)
	}
	return key
}

func (s *Store) CreateUser(email, password string) int {
	salt := make([]byte, 16)
	rand.Read(salt)
	hash := hashPassword(password, salt)

	s.mu.Lock()
	defer s.mu.Unlock()
	if slices.ContainsFunc(s.users, func(u User) bool { return u.Email == email }) {
		return 0
	}
	id := len(s.users) + 1
	s.users = append(s.users, User{id, email, salt, hash})
	return id
}

func (s *Store) CheckLogin(email, password string) int {
	s.mu.Lock()
	i := slices.IndexFunc(s.users, func(u User) bool { return u.Email == email })
	if i < 0 {
		s.mu.Unlock()
		return 0
	}
	user := s.users[i]
	s.mu.Unlock()
	if subtle.ConstantTimeCompare(user.Hash, hashPassword(password, user.Salt)) != 1 {
		return 0
	}
	return user.ID
}

func (s *Store) Email(userID int) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if userID == 0 {
		return ""
	}
	return s.users[userID-1].Email
}

func (s *Store) Session(id string) *Session {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.sessions[id]
}

func (s *Store) NewSession() (string, *Session) {
	s.mu.Lock()
	defer s.mu.Unlock()
	id, session := rand.Text(), &Session{}
	s.sessions[id] = session
	return id, session
}

// Renew signs the user in under a new session ID and keeps the cart.
func (s *Store) Renew(old *Session, userID int) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	for id, session := range s.sessions {
		if session == old {
			delete(s.sessions, id)
		}
	}
	id := rand.Text()
	s.sessions[id] = &Session{UserID: userID, items: old.items, promo: old.promo}
	return id
}

func (s *Store) DropSession(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.sessions, id)
}

func (s *Store) Cart(session *Session) Cart {
	s.mu.Lock()
	defer s.mu.Unlock()
	return session.cart()
}

func (session *Session) cart() Cart {
	cart := Cart{Items: slices.Clone(session.items), Promo: session.promo}
	for _, item := range cart.Items {
		cart.Subtotal += item.Total()
	}
	cart.Discount = (cart.Subtotal*promoCodes[cart.Promo] + 50) / 100
	cart.Total = cart.Subtotal - cart.Discount
	return cart
}

func (s *Store) AddToCart(session *Session, productID int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range session.items {
		if session.items[i].Product.ID == productID {
			session.items[i].Quantity = min(session.items[i].Quantity+1, 20)
			return
		}
	}
	session.items = append(session.items, CartItem{*findProduct(productID), 1})
}

// SetQuantity changes a cart line. A quantity of 0 removes it.
func (s *Store) SetQuantity(session *Session, productID, quantity int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	i := slices.IndexFunc(session.items, func(item CartItem) bool { return item.Product.ID == productID })
	if i < 0 {
		return
	}
	if quantity == 0 {
		session.items = slices.Delete(session.items, i, i+1)
		return
	}
	session.items[i].Quantity = quantity
}

func (s *Store) SetPromo(session *Session, code string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	session.promo = code
}

func (s *Store) PlaceOrder(session *Session, order Order) int {
	s.mu.Lock()
	defer s.mu.Unlock()
	cart := session.cart()
	order.ID = 1001 + len(s.orders)
	order.UserID = session.UserID
	order.Items = cart.Items
	order.Discount = cart.Discount
	order.Total = cart.Total
	order.PlacedAt = time.Now()
	s.orders = append(s.orders, order)
	session.items, session.promo = nil, ""
	return order.ID
}

func (s *Store) Orders(userID int) []Order {
	s.mu.Lock()
	defer s.mu.Unlock()
	var own []Order
	for _, order := range s.orders {
		if order.UserID == userID {
			own = append(own, order)
		}
	}
	slices.Reverse(own)
	return own
}

func (s *Store) Order(userID, id int) (Order, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, order := range s.orders {
		if order.ID == id && order.UserID == userID {
			return order, true
		}
	}
	return Order{}, false
}

func (s *Store) CancelOrder(userID, id int) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.orders {
		if s.orders[i].ID == id && s.orders[i].UserID == userID {
			s.orders[i].Cancelled = true
			return true
		}
	}
	return false
}
