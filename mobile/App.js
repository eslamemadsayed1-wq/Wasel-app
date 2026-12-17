import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, SafeAreaView, ScrollView, StatusBar,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { DEMO_STORES } from "./demo-data";

const API = (process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const money = n => `${Number(n || 0).toFixed(0)} ج.م`;

export default function App() {
  const [stores, setStores] = useState([]);
  const [demoMode, setDemoMode] = useState(false);
  const [selected, setSelected] = useState(null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [tab, setTab] = useState("home");
  const [error, setError] = useState("");

  async function request(path, options = {}) {
    const response = await fetch(API + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "تعذر الاتصال بالخادم");
    return data;
  }

  async function loadStores() {
    try {
      const data = await request("/api/stores");
      setStores(data.stores || []);
      setError("");
    } catch (e) {
      setDemoMode(true);
      setStores(DEMO_STORES);
      setError("وضع العرض التجريبي: المتاجر والأسعار توضيحية لحين ربط الخادم.");
    }
  }
  useEffect(() => { loadStores(); }, []);

  async function openStore(store) {
    if (demoMode) {
      setSelected(store);
      setProducts(store.products || []);
      setTab("store");
      return;
    }
    setBusy(true);
    try {
      const data = await request(`/api/stores/${store.id}/products`);
      setSelected(store);
      setProducts(data.products || []);
      setTab("store");
    } catch (e) { Alert.alert("تنبيه", e.message); }
    finally { setBusy(false); }
  }

  function addToCart(product) {
    if (cart.length && cart[0].storeId !== selected.id) {
      Alert.alert("السلة من متجر تاني", "أكد طلبك أو فضّي السلة قبل ما تطلب من متجر مختلف.");
      return;
    }
    setCart(old => {
      const found = old.find(x => x.id === product.id);
      return found ? old.map(x => x.id === product.id ? { ...x, quantity: x.quantity + 1 } : x)
        : [...old, { ...product, quantity: 1, storeId: selected.id, deliveryFee: Number(selected.delivery_fee || 0) }];
    });
    Alert.alert("اتضاف للسلة", product.name);
  }

  function changeQuantity(productId, delta) {
    setCart(old => old
      .map(item => item.id === productId ? { ...item, quantity: item.quantity + delta } : item)
      .filter(item => item.quantity > 0));
  }

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);
  const delivery = cart.length ? Number(cart[0].deliveryFee || 0) : 0;

  async function authenticate() {
    if (demoMode) {
      Alert.alert("حسابات التجربة", "تسجيل الدخول يحتاج تشغيل وربط الخادم. تقدر تتصفح المتاجر وتجرب السلة حالياً.");
      return;
    }
    setBusy(true);
    try {
      const path = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = authMode === "login" ? { phone, password } : { name, phone, password };
      const data = await request(path, { method: "POST", body: JSON.stringify(body) });
      setToken(data.token); setUser(data.user); setTab("home");
      Alert.alert("أهلاً بيك", `مرحباً ${data.user.name}`);
    } catch (e) { Alert.alert("تعذر الدخول", e.message); }
    finally { setBusy(false); }
  }

  async function placeOrder() {
    if (demoMode) {
      if (!cart.length || !address.trim()) {
        Alert.alert("بيانات ناقصة", "أضف منتجات واكتب عنوان التوصيل.");
        return;
      }
      setOrders(old => [{ id: Date.now(), address, total: subtotal + delivery, status: "طلب تجريبي — لم يُرسل للمندوب" }, ...old]);
      setCart([]);
      setTab("orders");
      Alert.alert("تم إنشاء طلب تجريبي", "الطلب محفوظ داخل هذه الجلسة فقط، ولم يتم إرساله لمتجر أو مندوب.");
      return;
    }
    if (!user) { setTab("account"); Alert.alert("سجل دخولك أولاً", "علشان نقدر نتابع طلبك."); return; }
    if (!cart.length || !address.trim()) { Alert.alert("بيانات ناقصة", "أضف منتجات واكتب عنوان التوصيل."); return; }
    if (cart.some(x => x.storeId !== cart[0].storeId)) { Alert.alert("تنبيه", "كل طلب لازم يكون من متجر واحد."); return; }
    setBusy(true);
    try {
      const data = await request("/api/orders", { method: "POST", body: JSON.stringify({
        storeId: cart[0].storeId, address, items: cart.map(x => ({ productId: x.id, quantity: x.quantity })), paymentMethod: "cash"
      })});
      setCart([]); setTab("orders");
      Alert.alert("طلبك اتسجل بنجاح", `رقم الطلب #${data.order.id}`);
      loadOrders();
    } catch (e) { Alert.alert("تعذر إنشاء الطلب", e.message); }
    finally { setBusy(false); }
  }

  async function loadOrders() {
    if (demoMode) return;
    try { const data = await request("/api/orders"); setOrders(data.orders || []); }
    catch (e) { Alert.alert("الطلبات", e.message); }
  }

  const Header = () => <View style={s.header}>
    <View><Text style={s.brand}>وصّـل</Text><Text style={s.tagline}>طلبك لحد عندك</Text></View>
    <TouchableOpacity style={s.cartBadge} onPress={() => setTab("cart")}><Text style={s.cartIcon}>🛒</Text><Text style={s.cartCount}>{cart.reduce((n,x)=>n+x.quantity,0)}</Text></TouchableOpacity>
  </View>;

  function StoreCard({ item }) {
    return <TouchableOpacity style={s.storeCard} onPress={() => openStore(item)}>
      <View style={s.storeIcon}><Text style={{fontSize:28}}>{item.category === "سوبر ماركت" ? "🛍️" : "🍔"}</Text></View>
      <View style={{flex:1}}>
        <Text style={s.storeName}>{item.name}</Text>
        <Text style={s.muted}>{item.description}</Text>
        <Text style={s.meta}>⭐ {item.rating}  ·  {item.eta}  ·  توصيل {money(item.delivery_fee)}</Text>
      </View>
      <Text style={s.chevron}>‹</Text>
    </TouchableOpacity>;
  }

  function ProductCard({ item }) {
    return <View style={s.productCard}>
      <View style={s.productIcon}><Text style={{fontSize:25}}>🍽️</Text></View>
      <View style={{flex:1}}><Text style={s.storeName}>{item.name}</Text><Text style={s.muted}>{item.description}</Text><Text style={s.price}>{money(item.price)}</Text></View>
      <TouchableOpacity style={s.addBtn} onPress={() => addToCart(item)}><Text style={s.addText}>+</Text></TouchableOpacity>
    </View>;
  }

  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" backgroundColor="#FFF8F0" />
    <Header />
    {tab === "home" && <ScrollView contentContainerStyle={s.content}>
      <View style={s.hero}><Text style={s.heroSmall}>كل اللي محتاجه.. في مشوار واحد</Text><Text style={s.heroTitle}>اطلب بسهولة،{ "\n" }ووصّل لحد بابك</Text><Text style={s.heroSub}>مطاعم وماركت واحتياجاتك اليومية في مكان واحد.</Text></View>
      <Text style={s.sectionTitle}>اختار من المتاجر</Text>
      {error ? <View style={s.errorBox}><Text style={s.errorText}>{error}</Text><TouchableOpacity onPress={loadStores}><Text style={s.retry}>إعادة المحاولة</Text></TouchableOpacity></View> : null}
      {stores.map(item => <StoreCard key={item.id} item={item} />)}
      {!stores.length && !error ? <ActivityIndicator color="#F47A35" style={{marginTop:30}} /> : null}
    </ScrollView>}
    {tab === "store" && <ScrollView contentContainerStyle={s.content}>
      <TouchableOpacity onPress={() => setTab("home")}><Text style={s.back}>→ رجوع للمتاجر</Text></TouchableOpacity>
      <Text style={s.sectionTitle}>{selected?.name}</Text><Text style={s.muted}>{selected?.description} · {selected?.eta}</Text>
      <Text style={[s.sectionTitle,{marginTop:24}]}>القائمة</Text>
      {products.map(item => <ProductCard key={item.id} item={item} />)}
    </ScrollView>}
    {tab === "cart" && <ScrollView contentContainerStyle={s.content}>
      <Text style={s.sectionTitle}>سلة مشترياتك</Text>
      {!cart.length ? <Text style={s.empty}>السلة لسه فاضية.. اختار حاجة تحبها 😊</Text> : cart.map(item => <View key={item.id} style={s.cartRow}>
        <View style={{flex:1}}><Text style={s.storeName}>{item.name}</Text><Text style={s.muted}>{money(item.price)} × {item.quantity}</Text></View>
        <View style={s.quantityControl}>
          <TouchableOpacity style={s.quantityButton} onPress={() => changeQuantity(item.id, 1)}><Text style={s.quantityText}>+</Text></TouchableOpacity>
          <Text style={s.quantityValue}>{item.quantity}</Text>
          <TouchableOpacity style={s.quantityButton} onPress={() => changeQuantity(item.id, -1)}><Text style={s.quantityText}>−</Text></TouchableOpacity>
        </View>
        <Text style={s.price}>{money(item.price * item.quantity)}</Text>
      </View>)}
      {cart.length > 0 && <>
        <Text style={s.fieldLabel}>عنوان التوصيل</Text><TextInput value={address} onChangeText={setAddress} placeholder="الشارع، المنطقة، رقم العقار" style={s.input} textAlign="right" />
        <View style={s.totalRow}><Text style={s.muted}>قيمة المنتجات</Text><Text style={s.storeName}>{money(subtotal)}</Text></View>
        <View style={s.totalRow}><Text style={s.muted}>التوصيل</Text><Text style={s.storeName}>{money(delivery)}</Text></View>
        <View style={s.totalRow}><Text style={s.sectionTitle}>الإجمالي</Text><Text style={s.price}>{money(subtotal + delivery)}</Text></View>
        <TouchableOpacity style={s.primary} onPress={placeOrder} disabled={busy}><Text style={s.primaryText}>{busy ? "جاري التنفيذ..." : "تأكيد الطلب · الدفع عند الاستلام"}</Text></TouchableOpacity>
      </>}
    </ScrollView>}
    {tab === "account" && <ScrollView contentContainerStyle={s.content}>
      <Text style={s.sectionTitle}>{user ? "حسابك" : "أهلاً بيك في وصّل"}</Text>
      {user ? <><Text style={s.accountName}>{user.name}</Text><Text style={s.muted}>{user.phone}</Text><TouchableOpacity style={s.primary} onPress={() => {setToken("");setUser(null);setTab("home");}}><Text style={s.primaryText}>تسجيل الخروج</Text></TouchableOpacity></> :
      <>
        <View style={s.switcher}><TouchableOpacity onPress={()=>setAuthMode("login")} style={[s.switchBtn,authMode==="login"&&s.switchActive]}><Text style={authMode==="login"?s.switchTextActive:s.switchText}>دخول</Text></TouchableOpacity><TouchableOpacity onPress={()=>setAuthMode("register")} style={[s.switchBtn,authMode==="register"&&s.switchActive]}><Text style={authMode==="register"?s.switchTextActive:s.switchText}>حساب جديد</Text></TouchableOpacity></View>
        {authMode==="register"&&<TextInput value={name} onChangeText={setName} placeholder="الاسم بالكامل" style={s.input} textAlign="right" />}
        <TextInput value={phone} onChangeText={setPhone} placeholder="رقم الموبايل 01xxxxxxxxx" keyboardType="phone-pad" style={s.input} textAlign="right" />
        <TextInput value={password} onChangeText={setPassword} placeholder="كلمة المرور (8 أحرف على الأقل)" secureTextEntry style={s.input} textAlign="right" />
        <TouchableOpacity style={s.primary} onPress={authenticate} disabled={busy}><Text style={s.primaryText}>{busy?"لحظة من فضلك...":authMode==="login"?"تسجيل الدخول":"إنشاء الحساب"}</Text></TouchableOpacity>
      </>}
    </ScrollView>}
    {tab === "orders" && <ScrollView contentContainerStyle={s.content}>
      <View style={s.totalRow}><Text style={s.sectionTitle}>طلباتي</Text><TouchableOpacity onPress={loadOrders}><Text style={s.retry}>تحديث</Text></TouchableOpacity></View>
      {!user ? <Text style={s.empty}>سجل دخولك لمتابعة طلباتك.</Text> : orders.map(o=><View key={o.id} style={s.orderCard}><Text style={s.storeName}>طلب رقم #{o.id}</Text><Text style={s.muted}>{o.address}</Text><View style={s.totalRow}><Text style={s.price}>{money(o.total)}</Text><Text style={s.status}>{o.status}</Text></View></View>)}
    </ScrollView>}
    <View style={s.nav}>
      {[[ "home","الرئيسية","⌂" ],["orders","طلباتي","▤"],["cart","السلة","🛒"],["account","حسابي","☺"]].map(([key,label,icon])=><TouchableOpacity key={key} style={s.navItem} onPress={()=>{setTab(key);if(key==="orders"&&user)loadOrders();}}><Text style={[s.navIcon,tab===key&&s.navOn]}>{icon}</Text><Text style={[s.navLabel,tab===key&&s.navOn]}>{label}</Text></TouchableOpacity>)}
    </View>
    {busy && <View style={s.busy}><ActivityIndicator color="#fff" /></View>}
  </SafeAreaView>;
}

const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#FFF8F0"},header:{paddingHorizontal:20,paddingVertical:14,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#F1E8DE"},
  brand:{fontSize:29,fontWeight:"900",color:"#F47A35",textAlign:"right"},tagline:{fontSize:11,color:"#8B8178",textAlign:"right",marginTop:-3},
  cartBadge:{backgroundColor:"#FFF0E5",borderRadius:16,padding:10,flexDirection:"row",alignItems:"center",gap:5},cartIcon:{fontSize:18},cartCount:{color:"#E96825",fontWeight:"800"},
  content:{padding:18,paddingBottom:35},hero:{backgroundColor:"#F47A35",borderRadius:24,padding:22,marginBottom:25,overflow:"hidden"},heroSmall:{color:"#FFE3D0",fontSize:13,textAlign:"right"},heroTitle:{color:"#fff",fontSize:27,fontWeight:"900",textAlign:"right",marginTop:10,lineHeight:37},heroSub:{color:"#FFF1E8",fontSize:13,textAlign:"right",marginTop:9},
  sectionTitle:{fontSize:21,fontWeight:"900",color:"#2D2926",textAlign:"right",marginBottom:14},storeCard:{backgroundColor:"#fff",borderRadius:18,padding:14,marginBottom:12,flexDirection:"row",alignItems:"center",gap:12,elevation:2,shadowColor:"#000",shadowOpacity:.04,shadowRadius:8},storeIcon:{width:58,height:58,borderRadius:17,backgroundColor:"#FFF1E6",alignItems:"center",justifyContent:"center"},storeName:{fontSize:16,fontWeight:"800",color:"#302A26",textAlign:"right"},muted:{fontSize:12,color:"#8C8178",textAlign:"right",marginTop:4},meta:{fontSize:11,color:"#D87536",textAlign:"right",marginTop:8},chevron:{fontSize:28,color:"#C5B8AD"},
  productCard:{backgroundColor:"#fff",borderRadius:17,padding:13,marginBottom:10,flexDirection:"row",alignItems:"center",gap:12},productIcon:{width:52,height:52,borderRadius:15,backgroundColor:"#FFF3E9",alignItems:"center",justifyContent:"center"},price:{fontSize:15,fontWeight:"900",color:"#F07832",textAlign:"right",marginTop:5},addBtn:{width:36,height:36,borderRadius:12,backgroundColor:"#F47A35",alignItems:"center",justifyContent:"center"},addText:{fontSize:25,color:"#fff",fontWeight:"700",lineHeight:29},
  back:{color:"#E87532",fontWeight:"700",textAlign:"right",marginBottom:20},empty:{textAlign:"center",color:"#8C8178",marginTop:50,fontSize:15},cartRow:{backgroundColor:"#fff",borderRadius:15,padding:14,marginBottom:9,flexDirection:"row",alignItems:"center",gap:10},quantityControl:{flexDirection:"row",alignItems:"center",gap:8},quantityButton:{width:28,height:28,borderRadius:9,backgroundColor:"#FFF0E5",alignItems:"center",justifyContent:"center"},quantityText:{fontSize:18,fontWeight:"900",color:"#E87532"},quantityValue:{fontWeight:"800",color:"#302A26",minWidth:12,textAlign:"center"},fieldLabel:{textAlign:"right",fontWeight:"800",color:"#302A26",marginTop:15,marginBottom:7},input:{backgroundColor:"#fff",borderRadius:13,padding:14,marginTop:10,borderWidth:1,borderColor:"#F0E5DA",color:"#302A26"},totalRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:13},primary:{backgroundColor:"#F47A35",borderRadius:15,padding:16,alignItems:"center",marginTop:18},primaryText:{color:"#fff",fontWeight:"900",fontSize:15},switcher:{flexDirection:"row",backgroundColor:"#F2E9E0",padding:4,borderRadius:13,marginBottom:12},switchBtn:{flex:1,padding:12,alignItems:"center",borderRadius:10},switchActive:{backgroundColor:"#fff"},switchText:{color:"#84796F",fontWeight:"700"},switchTextActive:{color:"#E87532",fontWeight:"900"},accountName:{fontSize:19,fontWeight:"900",textAlign:"right",marginTop:12},orderCard:{backgroundColor:"#fff",padding:15,borderRadius:16,marginBottom:12},status:{color:"#D87536",fontWeight:"800",fontSize:12},nav:{flexDirection:"row",justifyContent:"space-around",paddingVertical:10,paddingBottom:14,backgroundColor:"#fff",borderTopWidth:1,borderTopColor:"#F0E8E0"},navItem:{alignItems:"center",minWidth:65},navIcon:{fontSize:21,color:"#9A8F85"},navLabel:{fontSize:11,color:"#9A8F85",marginTop:3},navOn:{color:"#F07832",fontWeight:"900"},errorBox:{backgroundColor:"#FFF0EC",borderRadius:14,padding:13,marginBottom:15},errorText:{color:"#A84335",textAlign:"right",fontSize:12},retry:{color:"#E87532",fontWeight:"800",textAlign:"right",marginTop:8},busy:{position:"absolute",top:0,bottom:0,left:0,right:0,backgroundColor:"#0002",alignItems:"center",justifyContent:"center"}
});
