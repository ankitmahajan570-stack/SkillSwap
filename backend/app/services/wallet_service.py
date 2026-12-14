from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Member, Transaction, Wallet
from app.schemas import TransactionOut, WalletSummaryOut
from app.services.exceptions import NotFoundError


def get_wallet_summary(db: Session, member_id: str) -> WalletSummaryOut:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    wallet = db.query(Wallet).filter(Wallet.member_id == member_id).first()
    if not wallet:
        raise NotFoundError(f"Wallet for member '{member_id}' not found.")

    transactions = (
        db.query(Transaction)
        .filter(Transaction.member_id == member_id)
        .order_by(Transaction.created_at.desc(), Transaction.id.desc())
        .all()
    )

    total_earned = sum(t.amount for t in transactions if t.transaction_type == "EARNING")
    total_spent = abs(sum(t.amount for t in transactions if t.transaction_type == "BOOKING"))
    total_refunds = sum(t.amount for t in transactions if t.transaction_type == "REFUND")
    ledger_sum = sum(t.amount for t in transactions)
    is_consistent = (wallet.starting_credits + ledger_sum) == wallet.balance

    return WalletSummaryOut(
        member_id=member.id,
        member_name=member.name,
        starting_credits=wallet.starting_credits,
        current_balance=wallet.balance,
        total_earned=total_earned,
        total_spent=total_spent,
        total_refunds=total_refunds,
        ledger_sum=ledger_sum,
        is_ledger_consistent=is_consistent,
        transactions=[
            TransactionOut(
                id=t.id,
                member_id=t.member_id,
                booking_id=t.booking_id,
                transaction_type=t.transaction_type,
                amount=t.amount,
                description=t.description,
                created_at=t.created_at,
            )
            for t in transactions
        ],
    )


def get_member_transactions(db: Session, member_id: str) -> list[TransactionOut]:
    summary = get_wallet_summary(db, member_id)
    return summary.transactions


def verify_wallet_ledger_invariant(db: Session, member_id: str) -> bool:
    wallet = db.query(Wallet).filter(Wallet.member_id == member_id).first()
    if not wallet:
        return False
    ledger_sum = (
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(Transaction.member_id == member_id)
        .scalar()
    )
    return (wallet.starting_credits + int(ledger_sum)) == wallet.balance
