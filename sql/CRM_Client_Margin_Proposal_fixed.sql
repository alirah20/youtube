/*
================================================================================
 Bug fix: portfolio margin proposal query always returned 0 rows.

 Root cause
 ----------
 The final OPENQUERY (the "muf" management-fees lookup) filtered on:

     and t03.t03_m01_external_ref_no=''@portfolioNo''

 OPENQUERY's second argument is a plain string literal sent verbatim to the
 linked server -- SQL Server does NOT substitute T-SQL variables inside a
 string literal. So Oracle received the literal 8-character text
 '@portfolioNo' instead of the value of @portfolioNo ('391827'), matched no
 rows, and muf.clientid was always NULL. The outer clause
 "WHERE muf.clientid = @portfolioNo" then turned the LEFT JOIN into a filter
 that could never be satisfied, so the whole query returned no rows
 regardless of which portfolio was requested.

 Fix
 ---
 1. Build the Oracle-side query with the portfolio value spliced in via
    dynamic SQL (sp_executesql), the only way to parameterize an OPENQUERY
    pass-through query. To keep the escaping manageable and auditable, the
    dynamic part is isolated to just the management-fee lookup, which is
    executed once into a temp table; the rest of the (large) query stays
    static T-SQL and simply LEFT JOINs to that temp table.
 2. @portfolioNo is validated as numeric-only before being concatenated into
    the dynamic SQL / Oracle text, to prevent SQL injection into the linked
    server.
 3. The outer filter now uses "cust.TN_CLIENT_ID = @portfolioNo" instead of
    "muf.clientid = @portfolioNo". The original form silently turned the
    LEFT JOIN to muf into an inner join, so a portfolio with no MAF
    (management fee) history in Oracle would vanish entirely instead of
    showing up with a NULL currentManagment_Fees. Filtering on the driving
    table (cust) preserves the intended LEFT JOIN semantics.
================================================================================
*/

DECLARE @portfolioNo NVARCHAR(255) = '391827';

IF @portfolioNo IS NULL OR @portfolioNo = '' OR @portfolioNo LIKE '%[^0-9]%'
BEGIN
    RAISERROR('Invalid @portfolioNo: expected a numeric portfolio number.', 16, 1);
    RETURN;
END

IF OBJECT_ID('tempdb..#MgmtFees') IS NOT NULL DROP TABLE #MgmtFees;

CREATE TABLE #MgmtFees
(
    clientid                    NVARCHAR(50),
    transactiondate              DATE,
    t05_amt_in_settle_currency   FLOAT
);

DECLARE @sql NVARCHAR(MAX);

SET @sql = N'
INSERT INTO #MgmtFees (clientid, transactiondate, t05_amt_in_settle_currency)
SELECT clientid, transactiondate, t05_amt_in_settle_currency
FROM OPENQUERY(MUBASHER, ''
WITH x AS (
    SELECT
        t03.t03_m01_external_ref_no AS clientid,
        TRUNC(t05_date, ''''MM'''') AS transactiondate,
        ABS(t05_amt_in_settle_currency) / 1.15 AS t05_amt_in_settle_currency,
        ROW_NUMBER() OVER (
            PARTITION BY t03.t03_m01_external_ref_no
            ORDER BY t05_date DESC
        ) AS rn
    FROM mubasher_oms.t05_cash_account_log t05
    JOIN mubasher_oms.t03_cash_account t03
        ON t03.t03_account_id = t05.t05_cash_account_id
    WHERE t05_code IN (''''MAF'''')
      AND t05_date >= ADD_MONTHS(TRUNC(SYSDATE, ''''YEAR''''), -24)
      AND t03.t03_m01_external_ref_no = ''''' + CHAR(39) + CHAR(39) + @portfolioNo + CHAR(39) + CHAR(39) + N'''''
)
SELECT
    clientid,
    transactiondate,
    t05_amt_in_settle_currency
FROM x
WHERE rn = 1
'')';

EXEC sp_executesql @sql;

SELECT [Portfolio_No]
      ,[NIN]
      ,[ACCOUNT_TYPE]
      ,[RELATIONSHIP_MANAGER]
      ,[BRANCH_ID]
      ,[BRANCH_NAME]
      ,[ARBIC_NAME]
      ,[ENGLISH_NAME]
      ,[CREATED_DATE]
      ,[Cash_balance]
      ,[BALANCE]
      ,[STOCK_VALUE]
      ,[BONDS_VALUE]
      ,[Total_Local_Share_Position]
      ,[MARG_PORTFOLIO_VALUE]
      ,[DISCOUNT]
      ,[DISCOUNT_GROUP]
      ,[BANK_SEGMENT]
      ,[DATE_OF_BIRTH]
      ,[MARGION_LIMIT]
      ,[LAST_UPDATE]
      ,[NET_COMMISSION_PREVIOUS_2YEAR]
      ,[NET_COMMISSION_PREVIOUS_YEAR]
      ,[NET_COMMISSION_LAST_12M]
      ,[Turnover_PREVIOUS_2YEAR]
      ,[Turnover_PREVIOUS_YEAR]
      ,[Turnover_LAST_12M]
      ,[Margin_Interst_PREVIOUS_2YEAR]
      ,[Margin_Interst_PREVIOUS_YEAR]
      ,[Margin_Interst_LAST_12M]
      ,[Managment_Fees] AS currentManagment_Fees

  FROM --[ANBInvest_CustomReports].[dbo].[CRM_Client_Margin_Proposal]

  (
SELECT
    cust.TN_CLIENT_ID as Portfolio_No,
    NIN,
    ACCOUNT_TYPE,
    RELATIONSHIP_MANAGER,
    BRANCH_ID,
    BRANCH_NAME,
    ARBIC_NAME,
    ENGLISH_NAME,
    CREATED_DATE,
    Cash_balance,
    BALANCE,
    STOCK_VALUE,
    BONDS_VALUE,
    Total_Local_Share_Position,
    MARG_PORTFOLIO_VALUE,
    DISCOUNT,
    DISCOUNT_GROUP,
    BANK_SEGMENT,
    DATE_OF_BIRTH,
    CAST(MARGION_LIMIT AS FLOAT) as MARGION_LIMIT,
    LAST_UPDATE,
    NET_COMMISSION_PREVIOUS_2YEAR,
    NET_COMMISSION_PREVIOUS_YEAR,
    NET_COMMISSION_LAST_12M,
    Turnover_PREVIOUS_2YEAR,
    Turnover_PREVIOUS_YEAR,
    Turnover_LAST_12M,
    Margin_Interst_PREVIOUS_2YEAR as Margin_Interst_PREVIOUS_2YEAR,
    Margin_Interst_PREVIOUS_YEAR as Margin_Interst_PREVIOUS_YEAR,
    Last_12_Months_Interest as Margin_Interst_LAST_12M,
    muf.t05_amt_in_settle_currency as Managment_Fees

  FROM [ANBInvest_CustomReports].[dbo].[ANBC_CE_Customer_Data] cust
  left join
  ( SELECT
    PORTFOLIO,
    SUM(CASE
        WHEN TRANS_DATE >= DATEFROMPARTS(YEAR(GETDATE()) - 2, 1, 1)
             AND TRANS_DATE <= DATEFROMPARTS(YEAR(GETDATE()) - 2, 12, 31) THEN NET_COMMISSION
        ELSE 0 END) AS NET_COMMISSION_PREVIOUS_2YEAR,
    SUM(CASE
        WHEN TRANS_DATE >= DATEFROMPARTS(YEAR(GETDATE()) - 1, 1, 1)
             AND TRANS_DATE <= DATEFROMPARTS(YEAR(GETDATE()) - 1, 12, 31) THEN NET_COMMISSION
        ELSE 0 END) AS NET_COMMISSION_PREVIOUS_YEAR,
    SUM(CASE
        WHEN TRANS_DATE >= DATEFROMPARTS(YEAR(GETDATE()) - 2, 1, 1)
             AND TRANS_DATE <= DATEFROMPARTS(YEAR(GETDATE()) - 2, 12, 31) THEN Turnover
        ELSE 0 END) AS Turnover_PREVIOUS_2YEAR,
    SUM(CASE
        WHEN TRANS_DATE >= DATEFROMPARTS(YEAR(GETDATE()) - 1, 1, 1)
             AND TRANS_DATE <= DATEFROMPARTS(YEAR(GETDATE()) - 1, 12, 31) THEN Turnover
        ELSE 0 END) AS Turnover_PREVIOUS_YEAR,
    SUM(CASE
        WHEN TRANS_DATE >= DATEADD(MONTH, -12, CAST(GETDATE() AS DATE))
         AND TRANS_DATE <= CAST(GETDATE() AS DATE)
        THEN Turnover
        ELSE 0
    END) AS Turnover_LAST_12M,
    SUM(CASE
        WHEN TRANS_DATE >= DATEADD(MONTH, -12, CAST(GETDATE() AS DATE))
         AND TRANS_DATE <= CAST(GETDATE() AS DATE)
        THEN NET_COMMISSION
        ELSE 0
    END) AS NET_COMMISSION_LAST_12M
FROM [ANBInvest_CustomReports].[dbo].[ANBC_CE_Commission_Data]
WHERE TRANS_DATE >= DATEFROMPARTS(YEAR(GETDATE()) - 2, 1, 1)
GROUP BY PORTFOLIO) comm on (cust.TN_CLIENT_ID = comm.PORTFOLIO )
  left join
  OpenQuery(MUBASHER,'
SELECT
    t03.t03_m01_external_ref_no AS PortfolioNo,
SUM(
        CASE
            WHEN t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE), -12)
             AND t75.t75_created_date <= SYSDATE
            THEN t75.T75_INTEREST_CHARGE_AMT
                 - ROUND(t75.T75_OVEDRAW_AMT * SA.DR_FUND_PR1/100 / 360, 2)
        END
    ) AS Last_12_Months_Interest,
    SUM(
        CASE
            WHEN t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE, ''YEAR''), -12)
             AND t75.t75_created_date < TRUNC(SYSDATE, ''YEAR'')
            THEN t75.T75_INTEREST_CHARGE_AMT
                 - ROUND(t75.T75_OVEDRAW_AMT * SA.DR_FUND_PR1/100 / 360, 2)
        END
    ) AS Margin_Interst_PREVIOUS_YEAR,
    SUM(
        CASE
            WHEN t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE, ''YEAR''), -24)
             AND t75.t75_created_date < ADD_MONTHS(TRUNC(SYSDATE, ''YEAR''), -12)
            THEN t75.T75_INTEREST_CHARGE_AMT
                 - ROUND(t75.T75_OVEDRAW_AMT * SA.DR_FUND_PR1/100 / 360, 2)
        END
    ) AS Margin_Interst_PREVIOUS_2YEAR
FROM mubasher_oms.t75_daily_interest_for_charges t75
JOIN mubasher_oms.t03_cash_account t03
    ON t03.t03_account_id = t75.t75_cash_account_id
LEFT JOIN (
    SELECT PERIOD_DATE, DR_FUND_PR1
    FROM MUBASHER_OMS.M253_SAIBOR_BASIS_RATES_LOG
) SA
    ON t75.t75_created_date = SA.PERIOD_DATE
WHERE t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE, ''YEAR''), -24)
  AND t75.T75_CHARGES_CODE = ''MGNFEE''
GROUP BY t03.t03_m01_external_ref_no
') mu  on (mu.PortfolioNo = cust.TN_CLIENT_ID)
  left join #MgmtFees muf on (muf.clientid = cust.TN_CLIENT_ID)
  where cust.TN_CLIENT_ID = @portfolioNo
  ) a;

DROP TABLE #MgmtFees;
