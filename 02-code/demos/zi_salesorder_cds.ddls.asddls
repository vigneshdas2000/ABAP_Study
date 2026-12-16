// Demo: CDS view entity with associations, CASE, annotations
// Topic: 12 S/4HANA (CDS)
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Demo: Sales order header with value category'
@Metadata.allowExtensions: true
define view entity ZI_SalesOrder_Demo
  as select from vbak
  association [0..*] to vbap as _Item     on $projection.SalesOrder = _Item.vbeln
  association [0..1] to kna1 as _Customer on $projection.SoldToParty = _Customer.kunnr
{
  key vbeln                                   as SalesOrder,
      erdat                                   as CreationDate,
      vkorg                                   as SalesOrganization,
      kunnr                                   as SoldToParty,
      _Customer.name1                         as CustomerName,
      @Semantics.amount.currencyCode: 'Currency'
      netwr                                   as NetAmount,
      waerk                                   as Currency,
      case
        when netwr > 100000 then 'HIGH'
        when netwr > 10000  then 'MEDIUM'
        else 'LOW'
      end                                     as ValueCategory,
      _Item,
      _Customer
}
