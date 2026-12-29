from datetime import timedelta

from django import forms
from django.contrib.auth.models import User
from django.core.validators import RegexValidator
from django.utils import timezone


class SignupForm(forms.Form):
    email = forms.EmailField(widget=forms.EmailInput(attrs={"autocomplete": "email"}))
    password = forms.CharField(
        min_length=8,
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        error_messages={"min_length": "Password must be at least 8 characters."},
    )

    def clean_email(self):
        email = self.cleaned_data["email"].lower()
        if User.objects.filter(username=email).exists():
            raise forms.ValidationError("An account with this email already exists.")
        return email


class LoginForm(forms.Form):
    email = forms.EmailField(widget=forms.EmailInput(attrs={"autocomplete": "email"}))
    password = forms.CharField(widget=forms.PasswordInput(attrs={"autocomplete": "current-password"}))


class QuantityForm(forms.Form):
    quantity = forms.IntegerField(min_value=1, max_value=20)


class CheckoutForm(forms.Form):
    name = forms.CharField(label="Full name", max_length=100)
    address = forms.CharField(max_length=200)
    postcode = forms.CharField(validators=[RegexValidator(r"^\d{6}\Z", "Postcode must be 6 digits.")])
    delivery_date = forms.DateField(
        label="Delivery date",
        widget=forms.DateInput(attrs={"type": "date"}, format="%Y-%m-%d"),
    )

    def clean_delivery_date(self):
        date = self.cleaned_data["delivery_date"]
        if date < timezone.localdate() + timedelta(days=1):
            raise forms.ValidationError("Delivery date must be tomorrow or later.")
        return date
