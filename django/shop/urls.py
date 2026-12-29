from django.urls import path

from . import views

urlpatterns = [
    path("", views.shop, name="shop"),
    path("signup/", views.signup_view, name="signup"),
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
    path("cart/", views.cart_view, name="cart"),
    path("cart/promo/", views.cart_promo, name="cart_promo"),
    path("cart/<int:product_id>/add/", views.cart_add, name="cart_add"),
    path("cart/<int:product_id>/update/", views.cart_update, name="cart_update"),
    path("cart/<int:product_id>/remove/", views.cart_remove, name="cart_remove"),
    path("checkout/", views.checkout, name="checkout"),
    path("orders/", views.orders, name="orders"),
    path("orders/<int:order_id>/", views.order_detail, name="order"),
    path("orders/<int:order_id>/status/", views.order_status, name="order_status"),
    path("orders/<int:order_id>/cancel/", views.order_cancel, name="order_cancel"),
]
