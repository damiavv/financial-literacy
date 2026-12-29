# Member 2 plan: accounts, salary, budgeting and pet shop

Status: DRAFT. Example amounts are placeholders, not team decisions.

## 1. Accounts
- Register, log in, log out, and session timeout
- Passwords: bcrypt cost 10 or higher, maximum 72 bytes
- Maximum 5 failed logins per 15 minutes per account and IP address
- Every failed login shows the same message

## 2. Start of month
1. Add salary to unallocated
2. Take the loan repayment from unallocated (Member 3's rule)
3. Runs once per month, even if the page is refreshed

## 3. Budget
- Split unallocated between Needs, Wants, Savings and Investments
- Investment money goes into Savings first, then buys the holding
- Reject negative amounts and totals above unallocated
- Unallocated must be 0 to continue

## 4. Pet shop
- Food and soap use Needs; toys and accessories use Wants
- Reject the purchase if the balance is too low, and say why

## 5. Tests
| Situation | Expected result |
|---|---|
| Salary RM1000, repayment RM100 | Unallocated is RM900 |
| Page refreshed after salary | Salary is not added again |
| RM900 available, RM900 split | Player can continue |
| RM900 available, RM800 split | Cannot continue, RM100 left |
| RM900 available, RM950 split | Rejected |
| Needs RM20, food RM30 | Rejected, Needs stays RM20 |
| Correct password | Logged in |
| Wrong password | Same general error message |
| Login after 5 failures in 15 minutes | Blocked |

## 6. Questions
- Member 1: JavaScript or TypeScript? Which test tool?
- Member 1: Where are owned toys and accessories stored?
- Member 3: What happens if a repayment is more than unallocated?
- Team: Salary, item prices and stat changes?
- Team: Does unspent Needs and Wants money carry over?
- Team: How long before a session times out?