"""Hiba- és helyreállítási folyamat: az árfolyam-szolgáltató kiesik, majd visszatér.
A szolgáltatót a hívó (tooling/lab.py) állítja le és indítja el; a lépést a PHASE mondja meg."""

import os

import pytest

from bank import Bank, Customer, wait

pytestmark = pytest.mark.outage


def test_outage_phase(bank: Bank):
    customer = bank.customer()
    huf = customer.open("HUF")
    bank.fund(customer, huf="10", eur="1")
    if os.environ["PHASE"] == "down":
        wait("a devizás utalás elutasítása", lambda: rejected(customer), 90)
        bank.fund(customer, huf="10")  # azonos devizában közben is megy
        assert customer.balance("HUF") >= 20
    else:
        wait("a devizás utalás újra működik", lambda: customer.transfer("EUR", huf, "0.1")[0] == 200, 60)
        assert customer.balance("HUF") == 50


def rejected(customer: Customer) -> bool:
    before = customer.balance("EUR")
    status, body = customer.transfer("EUR", customer.accounts["HUF"], "0.01")
    if status == 200:
        return False  # a tárolt árfolyam még friss
    assert (status, body["code"]) == (503, "EXCHANGE_RATE_UNAVAILABLE")
    assert customer.balance("EUR") == before, "elutasításkor nem mozoghat pénz"
    return True
