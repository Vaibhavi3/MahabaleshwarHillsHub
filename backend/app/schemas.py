import json
from pydantic import BaseModel, EmailStr, Field, field_validator
from datetime import datetime
from typing import Optional, List, Literal

FitFeedback = Literal["runs_small", "true_to_size", "runs_large"]

class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    
class UserCreate(UserBase):
    password: str = Field(..., min_length=8)
    referral_code: Optional[str] = Field(None, max_length=20)
    
class UserUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None
    country: Optional[str] = None
    preferred_vibe: Optional[Literal["playful", "elegant", "cozy"]] = None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8)

class UserResponse(UserBase):
    id: int
    is_active: bool
    is_admin: bool
    loyalty_points: int = 0
    preferred_vibe: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ProductBase(BaseModel):
    name: str
    description: Optional[str] = None
    price: float = Field(..., ge=0)
    stock: int = Field(..., ge=0)
    category: str
    subcategory: Optional[str] = None

class ProductCreate(ProductBase):
    image_url: Optional[str] = None
    sku: Optional[str] = None
    parent_sku: Optional[str] = None
    mrp: Optional[float] = Field(None, ge=0)
    color: Optional[str] = None
    size: Optional[str] = None
    material: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = Field(None, ge=0)
    stock: Optional[int] = Field(None, ge=0)
    category: Optional[str] = None
    subcategory: Optional[str] = None
    image_url: Optional[str] = None
    sku: Optional[str] = None
    parent_sku: Optional[str] = None
    mrp: Optional[float] = Field(None, ge=0)
    color: Optional[str] = None
    size: Optional[str] = None
    material: Optional[str] = None
    is_featured: Optional[bool] = None

class ProductResponse(ProductBase):
    id: int
    image_url: Optional[str]
    images: List[str] = []
    sku: Optional[str] = None
    parent_sku: Optional[str] = None
    mrp: Optional[float] = None
    color: Optional[str]
    size: Optional[str]
    material: Optional[str]
    rating: float
    is_featured: bool
    created_at: datetime
    variant_count: Optional[int] = None

    @field_validator("images", mode="before")
    @classmethod
    def _parse_images(cls, v):
        if not v:
            return []
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
            except ValueError:
                return []
            return parsed if isinstance(parsed, list) else []
        return v

    class Config:
        from_attributes = True


class ProductBrowseResponse(BaseModel):
    """One page of the Products grid, filtered/sorted server-side so the
    browser only ever downloads a page's worth of listings instead of the
    whole catalogue."""
    items: List[ProductResponse]
    total: int


class ColorFacet(BaseModel):
    name: str
    count: int


class ProductFacetsResponse(BaseModel):
    colors: List[ColorFacet]


class UsualSizeResponse(BaseModel):
    """Whether this logged-in shopper has previously ordered some size/colour
    variant of this product line, and if so, which one - used to power a
    "you usually order..." nudge instead of guessing a size."""
    has_preference: bool
    variant: Optional[ProductResponse] = None
    ordered_count: int = 0
    last_ordered_at: Optional[datetime] = None

class AddressBase(BaseModel):
    label: str = Field("Home", max_length=20)
    full_name: str = Field(..., min_length=1, max_length=100)
    phone: str = Field(..., min_length=6, max_length=20)
    address_line1: str = Field(..., min_length=1, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: str = Field(..., min_length=1, max_length=50)
    state: str = Field(..., min_length=1, max_length=50)
    postal_code: str = Field(..., min_length=1, max_length=10)
    country: str = Field("India", max_length=50)
    is_default: bool = False

class AddressCreate(AddressBase):
    pass

class AddressUpdate(BaseModel):
    label: Optional[str] = Field(None, max_length=20)
    full_name: Optional[str] = Field(None, min_length=1, max_length=100)
    phone: Optional[str] = Field(None, min_length=6, max_length=20)
    address_line1: Optional[str] = Field(None, min_length=1, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: Optional[str] = Field(None, min_length=1, max_length=50)
    state: Optional[str] = Field(None, min_length=1, max_length=50)
    postal_code: Optional[str] = Field(None, min_length=1, max_length=10)
    country: Optional[str] = Field(None, max_length=50)
    is_default: Optional[bool] = None

class AddressResponse(AddressBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class CartItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1)

class CartItemUpdate(BaseModel):
    quantity: int = Field(..., ge=1)

class CartItemSwap(BaseModel):
    new_product_id: int

class CartItemResponse(BaseModel):
    id: int
    quantity: int
    product: ProductResponse

    class Config:
        from_attributes = True

class CartResponse(BaseModel):
    id: int
    user_id: int
    items: List[CartItemResponse] = []

    class Config:
        from_attributes = True

class CartSyncItem(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1)

class CartSyncRequest(BaseModel):
    items: List[CartSyncItem] = Field(default_factory=list, max_length=200)

class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int
    price: float

class OrderItemResponse(OrderItemCreate):
    id: int
    order_id: int
    product_name: Optional[str] = None
    product_image: Optional[str] = None
    cancelled: bool = False
    cancellation_reason: Optional[str] = None
    refund_amount: float = 0
    refund_status: str = "none"
    refund_method: Optional[str] = None
    store_credit_code: Optional[str] = None
    # Whether the current user has already reviewed this item's product -
    # computed per-request from the reviews table, never stored. Drives the
    # "Rate & Review" CTA on the order history page.
    reviewed: bool = False

    class Config:
        from_attributes = True


class OrderItemCancelRequest(BaseModel):
    reason: str
    refund_method: str = Field("original", pattern="^(original|store_credit)$")


class ProductPopularityResponse(BaseModel):
    purchased_recently: int


class OrderCreate(BaseModel):
    shipping_address: str
    payment_method: str
    notes: Optional[str] = None
    coupon_code: Optional[str] = None
    redeem_points: int = Field(0, ge=0)
    gift_card_code: Optional[str] = None
    is_gift: bool = False
    gift_message: Optional[str] = Field(None, max_length=300)
    # "Buy Now" checkout: an explicit item list that bypasses the account
    # cart entirely, so a direct-from-PDP purchase never reads from or
    # clears whatever the shopper already has saved in their bag.
    buy_now_items: Optional[List[CartItemCreate]] = None

class OrderUpdate(BaseModel):
    status: Optional[str] = None
    payment_status: Optional[str] = None
    tracking_number: Optional[str] = None
    carrier: Optional[str] = None
    notes: Optional[str] = None

class OrderCancelRequest(BaseModel):
    reason: str
    refund_method: str = Field("original", pattern="^(original|store_credit)$")

class OrderStatusHistoryResponse(BaseModel):
    id: int
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

class OrderResponse(BaseModel):
    id: int
    order_number: str
    user_id: int
    total_amount: float
    subtotal_amount: Optional[float] = None
    coupon_code: Optional[str] = None
    discount_amount: float = 0
    multibuy_discount_amount: float = 0
    bundle_discount_amount: float = 0
    status: str
    payment_status: str
    payment_method: str
    tracking_number: Optional[str] = None
    carrier: Optional[str] = None
    cancellation_reason: Optional[str] = None
    points_redeemed: int = 0
    points_discount_amount: float = 0
    points_earned: int = 0
    gift_card_code: Optional[str] = None
    gift_card_amount: float = 0
    is_gift: bool = False
    gift_message: Optional[str] = None
    refunded_amount: float = 0
    refund_method: Optional[str] = None
    store_credit_code: Optional[str] = None
    items: List[OrderItemResponse] = []
    status_history: List[OrderStatusHistoryResponse] = []
    created_at: datetime

    class Config:
        from_attributes = True


class ReorderSkippedItem(BaseModel):
    product_id: int
    product_name: str
    reason: str


class ReorderAvailableItem(BaseModel):
    product_id: int
    name: str
    price: float
    image_url: Optional[str] = None
    stock: int
    quantity: int
    category: Optional[str] = None


class ReorderResponse(BaseModel):
    available: List[ReorderAvailableItem] = []
    skipped: List[ReorderSkippedItem] = []


class OrderTrackingRequest(BaseModel):
    order_number: str = Field(..., min_length=1, max_length=50)
    email: EmailStr


class TrackedOrderItem(BaseModel):
    product_name: Optional[str] = None
    product_image: Optional[str] = None
    quantity: int
    price: float

    class Config:
        from_attributes = True


class OrderTrackingResponse(BaseModel):
    """Deliberately narrower than OrderResponse - no shipping address, no
    coupon/gift-card/points breakdown, no internal user id - since this is
    reachable without logging in once the order number + email match."""
    order_number: str
    status: str
    payment_status: str
    tracking_number: Optional[str] = None
    carrier: Optional[str] = None
    total_amount: float
    created_at: datetime
    items: List[TrackedOrderItem] = []
    status_history: List[OrderStatusHistoryResponse] = []

    class Config:
        from_attributes = True


class CouponBase(BaseModel):
    code: str = Field(..., min_length=3, max_length=50)
    description: Optional[str] = None
    discount_type: str = Field("percent", pattern="^(percent|flat)$")
    discount_value: float = Field(..., gt=0)
    min_order_value: float = Field(0, ge=0)
    max_discount: Optional[float] = Field(None, gt=0)
    usage_limit: Optional[int] = Field(None, gt=0)
    is_active: bool = True
    expires_at: Optional[datetime] = None
    is_featured: bool = False

class CouponCreate(CouponBase):
    pass

class CouponUpdate(BaseModel):
    description: Optional[str] = None
    discount_type: Optional[str] = Field(None, pattern="^(percent|flat)$")
    discount_value: Optional[float] = Field(None, gt=0)
    min_order_value: Optional[float] = Field(None, ge=0)
    max_discount: Optional[float] = Field(None, gt=0)
    usage_limit: Optional[int] = Field(None, gt=0)
    is_active: Optional[bool] = None
    expires_at: Optional[datetime] = None
    is_featured: Optional[bool] = None

class CouponResponse(CouponBase):
    id: int
    used_count: int
    created_at: datetime

    class Config:
        from_attributes = True

class CouponPublicResponse(BaseModel):
    """Trimmed coupon view for the public "Available Offers" listing - no
    usage_limit/used_count, which are internal admin bookkeeping."""
    code: str
    description: Optional[str] = None
    discount_type: str
    discount_value: float
    min_order_value: float
    max_discount: Optional[float] = None

    class Config:
        from_attributes = True

class FeaturedCouponResponse(BaseModel):
    """Public "Flash Sale" view for the homepage/PLP countdown banner -
    adds expires_at (needed to count down to) on top of the public offer
    fields, still no usage_limit/used_count."""
    code: str
    description: Optional[str] = None
    discount_type: str
    discount_value: float
    min_order_value: float
    max_discount: Optional[float] = None
    expires_at: datetime

    class Config:
        from_attributes = True

class CouponValidateRequest(BaseModel):
    code: str
    order_total: float = Field(..., ge=0)

class CouponValidateResponse(BaseModel):
    valid: bool
    message: str
    discount_amount: float = 0
    final_total: float = 0

class ReviewCreate(BaseModel):
    product_id: int
    rating: int = Field(..., ge=1, le=5)
    title: Optional[str] = None
    comment: Optional[str] = None
    fit: Optional[FitFeedback] = None

class ReviewUpdate(BaseModel):
    rating: Optional[int] = Field(None, ge=1, le=5)
    title: Optional[str] = None
    comment: Optional[str] = None
    fit: Optional[FitFeedback] = None

class ReviewResponse(BaseModel):
    id: int
    user_id: int
    product_id: int
    rating: int
    title: Optional[str]
    comment: Optional[str]
    fit: Optional[str] = None
    helpful_count: int
    verified_purchase: bool
    reviewer_name: str
    voted_helpful: bool
    photo_ids: list[int]
    created_at: datetime

    class Config:
        from_attributes = True

class ReviewHelpfulResponse(BaseModel):
    helpful_count: int
    voted_helpful: bool

class QuestionCreate(BaseModel):
    product_id: int
    question: str = Field(..., min_length=3, max_length=500)

class AnswerCreate(BaseModel):
    answer: str = Field(..., min_length=1, max_length=1000)

class AnswerResponse(BaseModel):
    id: int
    question_id: int
    user_id: int
    answer: str
    is_seller_answer: bool
    answerer_name: str
    created_at: datetime

    class Config:
        from_attributes = True

class QuestionResponse(BaseModel):
    id: int
    product_id: int
    user_id: int
    question: str
    asker_name: str
    answers: list[AnswerResponse]
    created_at: datetime

    class Config:
        from_attributes = True

class PaymentCreate(BaseModel):
    order_id: int
    amount: float
    payment_method: str

class PaymentResponse(BaseModel):
    id: int
    order_id: int
    amount: float
    status: str
    transaction_id: Optional[str]
    refunded_amount: float = 0
    refund_status: str = "none"
    created_at: datetime

    class Config:
        from_attributes = True

class WishlistItemResponse(BaseModel):
    id: int
    created_at: datetime
    price_at_add: Optional[float] = None
    collection_id: Optional[int] = None
    product: ProductResponse

    class Config:
        from_attributes = True


class WishlistSyncRequest(BaseModel):
    product_ids: List[int] = Field(default_factory=list, max_length=200)


class WishlistCollectionResponse(BaseModel):
    id: int
    name: str
    created_at: datetime
    item_count: int = 0

    class Config:
        from_attributes = True


class WishlistCollectionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)


class WishlistCollectionUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)


class WishlistItemCollectionUpdate(BaseModel):
    collection_id: Optional[int] = None


class WishlistShareStatusResponse(BaseModel):
    enabled: bool
    token: Optional[str] = None


class SharedWishlistResponse(BaseModel):
    owner_first_name: Optional[str] = None
    items: List[WishlistItemResponse]


class SavedForLaterItemResponse(BaseModel):
    id: int
    quantity: int
    created_at: datetime
    product: ProductResponse

    class Config:
        from_attributes = True


class SaveForLaterCreate(BaseModel):
    quantity: int = Field(1, ge=1)


class RecentlyViewedResponse(BaseModel):
    id: int
    viewed_at: datetime
    product: ProductResponse

    class Config:
        from_attributes = True


class StockAlertStatus(BaseModel):
    subscribed: bool


class StockAlertResponse(BaseModel):
    id: int
    product_id: int
    notified: bool
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: int
    type: str
    title: str
    body: Optional[str] = None
    link: Optional[str] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class UnreadNotificationCountResponse(BaseModel):
    unread_count: int


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class LoginRequest(BaseModel):
    username: str
    password: str

class PhoneTokenRequest(BaseModel):
    id_token: str = Field(..., min_length=20)

class PhoneRegisterRequest(PhoneTokenRequest):
    first_name: str = Field(..., min_length=1, max_length=50)
    last_name: Optional[str] = Field(None, max_length=50)
    email: Optional[EmailStr] = None
    referral_code: Optional[str] = Field(None, max_length=20)

class PhoneVerifyResponse(BaseModel):
    new_user: bool
    phone: str
    access_token: Optional[str] = None
    token_type: Optional[str] = None
    user: Optional[UserResponse] = None

class GoogleTokenRequest(BaseModel):
    id_token: str = Field(..., min_length=20)
    referral_code: Optional[str] = Field(None, max_length=20)

class GoogleLoginResponse(BaseModel):
    new_user: bool
    access_token: str
    token_type: str
    user: UserResponse

class CRMLeadCreate(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=80)
    last_name: Optional[str] = Field(None, max_length=80)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=30)
    company: Optional[str] = Field(None, max_length=150)
    source: str = Field("website", max_length=50)
    status: str = Field("new", max_length=30)
    value: float = Field(0, ge=0)
    notes: Optional[str] = None

class CRMLeadUpdate(BaseModel):
    first_name: Optional[str] = Field(None, min_length=1, max_length=80)
    last_name: Optional[str] = Field(None, max_length=80)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=30)
    company: Optional[str] = Field(None, max_length=150)
    source: Optional[str] = Field(None, max_length=50)
    status: Optional[str] = Field(None, max_length=30)
    value: Optional[float] = Field(None, ge=0)
    notes: Optional[str] = None

class CRMLeadResponse(CRMLeadCreate):
    id: int
    assigned_to_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class CRMActivityCreate(BaseModel):
    customer_id: Optional[int] = None
    lead_id: Optional[int] = None
    type: str = Field("note", max_length=30)
    title: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None
    due_date: Optional[datetime] = None

class CRMActivityUpdate(BaseModel):
    type: Optional[str] = Field(None, max_length=30)
    title: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    completed: Optional[bool] = None

class CRMActivityResponse(CRMActivityCreate):
    id: int
    created_by_id: int
    completed: bool
    created_at: datetime
    updated_at: Optional[datetime] = None
    customer_name: Optional[str] = None
    lead_name: Optional[str] = None

    class Config:
        from_attributes = True

class ReturnRequestCreate(BaseModel):
    request_type: str = Field(..., pattern="^(return|exchange)$")
    reason: str = Field(..., min_length=1, max_length=255)
    comment: Optional[str] = None
    exchange_product_id: Optional[int] = None
    refund_preference: str = Field("original", pattern="^(original|store_credit)$")

class ReturnRequestStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(requested|approved|rejected|picked_up|completed)$")

class ReturnRequestResponse(BaseModel):
    id: int
    order_item_id: int
    order_number: Optional[str] = None
    product_name: Optional[str] = None
    product_image: Optional[str] = None
    quantity: Optional[int] = None
    user_id: int
    user_email: Optional[str] = None
    request_type: str
    reason: str
    comment: Optional[str] = None
    exchange_product_id: Optional[int] = None
    exchange_product_name: Optional[str] = None
    status: str
    refund_amount: float = 0
    refund_status: str = "none"
    refund_preference: str = "original"
    store_credit_code: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class CRMCustomerSummary(BaseModel):
    id: int
    name: str
    email: EmailStr
    phone: Optional[str] = None
    city: Optional[str] = None
    created_at: datetime
    order_count: int = 0
    lifetime_value: float = 0.0
    last_order_at: Optional[datetime] = None

class CRMCustomerOrder(BaseModel):
    id: int
    order_number: str
    total_amount: float
    status: str
    payment_status: str
    created_at: datetime

class CRMCustomerDetail(BaseModel):
    customer: CRMCustomerSummary
    orders: List[CRMCustomerOrder] = []
    activities: List[CRMActivityResponse] = []

class CRMRecentOrder(BaseModel):
    id: int
    order_number: str
    customer_name: str
    total_amount: float
    status: str
    created_at: datetime

class CRMOverviewResponse(BaseModel):
    total_customers: int
    total_orders: int
    total_revenue: float
    active_leads: int
    open_tasks: int
    recent_orders: List[CRMRecentOrder] = []
    pipeline: dict

class LoyaltyBalanceResponse(BaseModel):
    points_balance: int
    points_value_inr: float
    earn_rate_description: str
    redeem_rate_description: str
    tier_name: str
    tier_earn_multiplier: float
    lifetime_spend: float
    next_tier_name: Optional[str] = None
    amount_to_next_tier: Optional[float] = None
    tier_progress_pct: float

class LoyaltyTransactionResponse(BaseModel):
    id: int
    order_id: Optional[int] = None
    points: int
    reason: str
    created_at: datetime

    class Config:
        from_attributes = True

class RecommendationsForYouResponse(BaseModel):
    personalized: bool
    products: List[ProductResponse] = []


class StyleFinderResponse(BaseModel):
    # False when no product matched every answer (including vibe) and the
    # list below was broadened by dropping the vibe filter - so the UI can
    # say so honestly instead of implying every result is a perfect match.
    exact: bool
    products: List[ProductResponse] = []


class MyStyleResponse(BaseModel):
    vibe: Optional[str] = None
    vibe_label: Optional[str] = None
    products: List[ProductResponse] = []

class ReferralItemResponse(BaseModel):
    id: int
    referred_name: str
    status: str
    reward_points: int
    created_at: datetime
    completed_at: Optional[datetime] = None

class ReferralSummaryResponse(BaseModel):
    referral_code: Optional[str] = None
    referee_bonus_points: int
    referrer_bonus_points: int
    total_referrals: int = 0
    completed_referrals: int = 0
    pending_referrals: int = 0
    points_earned_from_referrals: int = 0
    referrals: List[ReferralItemResponse] = []


class GiftCardCreate(BaseModel):
    amount: float = Field(..., gt=0)
    recipient_name: str = Field(..., min_length=1, max_length=100)
    recipient_email: EmailStr
    sender_name: Optional[str] = Field(None, max_length=100)
    message: Optional[str] = Field(None, max_length=500)


class GiftCardResponse(BaseModel):
    id: int
    code: Optional[str] = None
    initial_value: float
    balance: float
    status: str
    recipient_name: str
    recipient_email: str
    sender_name: Optional[str] = None
    message: Optional[str] = None
    source_order_id: Optional[int] = None
    source_order_number: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class GiftCardValidateRequest(BaseModel):
    code: str


class GiftCardValidateResponse(BaseModel):
    valid: bool
    message: str
    balance: float = 0


class SupportTicketCreate(BaseModel):
    category: str = Field(..., pattern="^(order|payment|product|account|other)$")
    subject: str = Field(..., min_length=1, max_length=150)
    message: str = Field(..., min_length=1, max_length=2000)
    order_id: Optional[int] = None


class SupportTicketAdminUpdate(BaseModel):
    status: Optional[str] = Field(None, pattern="^(open|in_progress|resolved)$")
    admin_reply: Optional[str] = Field(None, max_length=2000)


class SupportTicketResponse(BaseModel):
    id: int
    user_id: int
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    order_id: Optional[int] = None
    order_number: Optional[str] = None
    category: str
    subject: str
    message: str
    status: str
    admin_reply: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SupportTicketMessageCreate(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


class SupportTicketMessageResponse(BaseModel):
    id: int
    ticket_id: int
    sender_type: str
    message: str
    created_at: datetime

    class Config:
        from_attributes = True


class SearchQueryLogCreate(BaseModel):
    term: str = Field(..., min_length=1, max_length=100)


class TrendingSearchTerm(BaseModel):
    term: str
    count: int


class CollectionCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=100)
    slug: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=1000)
    banner_image_url: Optional[str] = Field(None, max_length=500)
    is_active: bool = True
    display_order: int = 0


class CollectionUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=100)
    slug: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=1000)
    banner_image_url: Optional[str] = Field(None, max_length=500)
    is_active: Optional[bool] = None
    display_order: Optional[int] = None


class CollectionProductAdd(BaseModel):
    product_id: int
    display_order: int = 0


class CollectionResponse(BaseModel):
    id: int
    title: str
    slug: str
    description: Optional[str] = None
    banner_image_url: Optional[str] = None
    is_active: bool
    display_order: int
    product_count: int = 0
    cover_image: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class CollectionDetailResponse(CollectionResponse):
    products: List[ProductResponse] = []


class BundleCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=100)
    slug: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=1000)
    banner_image_url: Optional[str] = Field(None, max_length=500)
    bundle_price: float = Field(..., gt=0)
    is_active: bool = True
    display_order: int = 0


class BundleUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=100)
    slug: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=1000)
    banner_image_url: Optional[str] = Field(None, max_length=500)
    bundle_price: Optional[float] = Field(None, gt=0)
    is_active: Optional[bool] = None
    display_order: Optional[int] = None


class BundleProductAdd(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1, le=20)
    display_order: int = 0


class BundleItemResponse(BaseModel):
    product: ProductResponse
    quantity: int

    class Config:
        from_attributes = True


class BundleResponse(BaseModel):
    id: int
    title: str
    slug: str
    description: Optional[str] = None
    banner_image_url: Optional[str] = None
    bundle_price: float
    is_active: bool
    display_order: int
    cover_image: Optional[str] = None
    regular_total: float = 0
    savings_amount: float = 0
    item_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True


class BundleDetailResponse(BundleResponse):
    items: List[BundleItemResponse] = []


class PincodeLookupResult(BaseModel):
    valid: bool
    found: bool
    city: Optional[str] = None
    state: Optional[str] = None
    service_unavailable: bool = False
