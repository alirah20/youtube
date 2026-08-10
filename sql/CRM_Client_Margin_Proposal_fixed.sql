DECLARE @portfolioNo NVARCHAR(255) = '391827';

/*
  Fix: OPENQUERY sends its second argument as a literal string to the Oracle
  linked server -- T-SQL never interpolates variables inside a string
  literal. The original line

      and t03.t03_m01_external_ref_no=''@portfolioNo''

  therefore sent Oracle the literal 8-character text '@portfolioNo', which
  never matched a real portfolio number, so muf.clientid was always NULL and
  "WHERE muf.clientid = @portfolioNo" filtered out every row.

  Fix: run the whole query via sp_executesql and splice @portfolioNo's real
  value into that one line using CHAR(39) concatenation (breaking out of the
  string literal), instead of writing the variable name inside quotes. Every
  other single quote in the two OPENQUERY blocks is mechanically doubled
  because the query is now nested one level deeper (inside the dynamic SQL
  string) -- that's standard OPENQUERY-in-dynamic-SQL escaping, no other
  logic changed.
*/

IF @portfolioNo IS NULL OR @portfolioNo = '' OR @portfolioNo LIKE '%[^0-9]%'
BEGIN
    RAISERROR('Invalid @portfolioNo: expected a numeric portfolio number.', 16, 1);
    RETURN;
END

DECLARE @sql NVARCHAR(MAX);

SET @sql = N'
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
  ,[Managment_Fees] as currentManagment_Fees

  FROM --[ANBInvest_CustomReports].[dbo].[CRM_Client_Margin_Proposal]

  (
SELECT
TN_CLIENT_ID as Portfolio_No,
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
t05_amt_in_settle_currency as Managment_Fees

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
OpenQuery(MUBASHER,''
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
            WHEN t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE, ''''YEAR''''), -12)
             AND t75.t75_created_date < TRUNC(SYSDATE, ''''YEAR'''')
            THEN t75.T75_INTEREST_CHARGE_AMT
                 - ROUND(t75.T75_OVEDRAW_AMT * SA.DR_FUND_PR1/100 / 360, 2)
        END
    ) AS Margin_Interst_PREVIOUS_YEAR,
    SUM(
        CASE
            WHEN t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE, ''''YEAR''''), -24)
             AND t75.t75_created_date < ADD_MONTHS(TRUNC(SYSDATE, ''''YEAR''''), -12)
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
WHERE t75.t75_created_date >= ADD_MONTHS(TRUNC(SYSDATE, ''''YEAR''''), -24)
  AND t75.T75_CHARGES_CODE = ''''MGNFEE''''
GROUP BY t03.t03_m01_external_ref_no
'') mu  on (mu.PortfolioNo = cust.TN_CLIENT_ID)
left join
OpenQuery(MUBASHER,''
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
   --   and t03.t03_m01_external_ref_no=''''11183991''''
      and t03.t03_m01_external_ref_no=' + CHAR(39) + CHAR(39) + @portfolioNo + CHAR(39) + CHAR(39) + N'
)
SELECT
    clientid,
    transactiondate,
    t05_amt_in_settle_currency
FROM x
WHERE rn = 1
'') muf on (muf.clientid = cust.TN_CLIENT_ID)
where  muf.clientid = @portfolioNo
  ) a
';

EXEC sp_executesql @sql;
