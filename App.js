import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, Alert, ActivityIndicator, Image
} from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as ImagePicker from 'expo-image-picker';

// SUPABASE
const SUPABASE_URL = 'https://djaupzuzfawglcbrudmk.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// COULEURS RAS MARKET
const COLORS = {
  beige: '#F5EBDD',
  brown: '#68452F',
  dark: '#392719',
  white: '#FFFFFF',
  light: '#E9D9C5',
  muted: '#8A7868',
};

const initialProducts = [
  { id: 'demo1', name: 'Sac élégant', price: 12000, category: 'Accessoires', emoji: '👜' },
  { id: 'demo2', name: 'Chaussures tendance', price: 18000, category: 'Vêtements', emoji: '👟' },
  { id: 'demo3', name: 'Montre classique', price: 15000, category: 'Accessoires', emoji: '⌚' },
  { id: 'demo4', name: 'Lunettes de soleil', price: 7000, category: 'Accessoires', emoji: '🕶️' },
  { id: 'demo5', name: 'Robe tendance', price: 14000, category: 'Vêtements', emoji: '👗' },
  { id: 'demo6', name: 'T-shirt élégant', price: 8000, category: 'Vêtements', emoji: '👕' },
];

const money = n => `${Number(n).toLocaleString('fr-FR')} FCFA`;

export default function App() {
  const [page, setPage] = useState('Accueil');
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Tout');

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [isSignup, setIsSignup] = useState(true);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountRole, setAccountRole] = useState('client');

  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productCategory, setProductCategory] = useState('Vêtements');
  const [productImage, setProductImage] = useState(null);
  const [productStatus, setProductStatus] = useState('');

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [inbox, setInbox] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const categories = ['Tout', 'Vêtements', 'Accessoires'];

  const user = session?.user;
  const userRole = user?.user_metadata?.role || 'client';

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
      }
    );

    checkSession();
    loadProducts();

    return () => listener.subscription.unsubscribe();
  }, []);

  // SESSION
  async function checkSession() {
    const { data, error } = await supabase.auth.getSession();

    if (!error) setSession(data.session);

    setLoading(false);
  }

  // CHARGEMENT DES PRODUITS
  async function loadProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.log('Erreur produits:', error.message);
      return;
    }

    if (data) {
      const formatted = data
        .filter(p => ['Vêtements', 'Accessoires'].includes(p.category))
        .map(p => ({
          ...p,
          id: String(p.id),
          price: Number(p.price),
          image_url: p.image_url || null,
          emoji: p.category === 'Accessoires' ? '👜' : '👕',
        }));

      setProducts(formatted);
    }
  }

  // PHOTO PRODUIT
  async function chooseProductImage() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Autorisation nécessaire',
          'Autorise RAS MARKET à accéder à tes photos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length) {
        setProductImage(result.assets[0]);
        setProductStatus('Photo sélectionnée.');
      }
    } catch (error) {
      Alert.alert('Erreur', error.message);
    }
  }

  // ENVOI PHOTO
  async function uploadProductImage() {
    if (!productImage || !user) {
      throw new Error('Photo ou connexion manquante.');
    }

    const asset = productImage;

    const extension = (
      asset.fileName || asset.uri.split('.').pop() || 'jpg'
    )
      .split('.')
      .pop()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'jpg';

    const filePath = `${user.id}/${Date.now()}.${extension}`;

    let fileBody;

    if (asset.file) {
      fileBody = asset.file;
    } else {
      const response = await fetch(asset.uri);

      if (!response.ok) {
        throw new Error('Impossible de lire la photo.');
      }

      fileBody = await response.arrayBuffer();
    }

    const { error } = await supabase.storage
      .from('product-images')
      .upload(filePath, fileBody, {
        contentType: asset.mimeType || 'image/jpeg',
        upsert: false,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from('product-images')
      .getPublicUrl(filePath);

    if (!data?.publicUrl) {
      throw new Error('Adresse de photo indisponible.');
    }

    return data.publicUrl;
  }

  // INSCRIPTION
  async function signUp() {
    if (
      !fullName.trim() ||
      !phone.trim() ||
      !email.trim() ||
      password.length < 6
    ) {
      Alert.alert(
        'Informations manquantes',
        'Entre ton nom, ton téléphone, ton e-mail et un mot de passe de 6 caractères minimum.'
      );
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: phone.trim(),
          role: accountRole,
        },
      },
    });

    setLoading(false);

    if (error) {
      Alert.alert('Erreur', error.message);
      return;
    }

    if (data.session) {
      setSession(data.session);
      setPage('Accueil');
      Alert.alert('Bienvenue', 'Ton compte est créé.');
    } else {
      Alert.alert(
        'Inscription enregistrée',
        'Vérifie ton e-mail puis connecte-toi.'
      );
      setIsSignup(false);
    }
  }

  // CONNEXION
  async function signIn() {
    if (!email.trim() || !password) {
      Alert.alert('Information manquante', 'Entre ton e-mail et ton mot de passe.');
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (error) {
      Alert.alert('Connexion impossible', error.message);
      return;
    }

    setSession(data.session);
    setPage('Accueil');
    Alert.alert('Bienvenue sur RAS MARKET !');
  }

  // ACTIVATION VENDEUR
  async function repairSellerAccount() {
    if (!user) {
      Alert.alert('Connexion nécessaire');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { role: 'seller' },
      });

      if (error) throw error;

      if (data.user) {
        setSession(current =>
          current ? { ...current, user: data.user } : current
        );
      }

      Alert.alert('Félicitations', 'Ton compte vendeur est activé.');
    } catch (error) {
      Alert.alert('Erreur', error.message);
    } finally {
      setLoading(false);
    }
  }

  // DÉCONNEXION
  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      Alert.alert('Erreur', error.message);
      return;
    }

    setSession(null);
    setActiveChat(null);
    setMessages([]);
    setInbox([]);
    setPage('Accueil');

    Alert.alert('Déconnexion', 'Tu es déconnecté.');
  }

  // FILTRAGE
  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) &&
    (category === 'Tout' || p.category === category)
  );

  // ==================================
  // MESSAGERIE CLIENT - VENDEUR
  // ==================================

  // CHARGER UNE CONVERSATION
  async function loadConversation(otherUserId, productId = null) {
    if (!user || !otherUserId) return;

    setMessagesLoading(true);

    let query = supabase
      .from('messages')
      .select('*')
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`
      )
      .order('created_at', { ascending: true });

    if (productId) {
      query = query.eq('product_id', String(productId));
    }

    const { data, error } = await query;

    setMessagesLoading(false);

    if (error) {
      Alert.alert('Erreur de messagerie', error.message);
      return;
    }

    setMessages(data || []);
  }

  // OUVRIR UNE CONVERSATION DEPUIS UN ARTICLE
  async function openSellerChat(product) {
    if (!user) {
      Alert.alert(
        'Connexion nécessaire',
        'Connecte-toi pour contacter le vendeur.'
      );
      setPage('Compte');
      return;
    }

    if (!product.seller_id) {
      Alert.alert(
        'Vendeur indisponible',
        'Cet article de démonstration ne possède pas encore de vendeur.'
      );
      return;
    }

    if (product.seller_id === user.id) {
      Alert.alert(
        'Information',
        'Tu ne peux pas contacter ton propre compte.'
      );
      return;
    }

    const chat = {
      otherUserId: product.seller_id,
      productId: String(product.id),
      productName: product.name,
    };

    setActiveChat(chat);
    setMessages([]);
    setMessage('');
    setPage('Messages');

    await loadConversation(chat.otherUserId, chat.productId);
  }

  // CHARGER LES CONVERSATIONS REÇUES PAR UN VENDEUR
  async function loadInbox() {
    if (!user) return;

    setMessagesLoading(true);

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('receiver_id', user.id)
      .order('created_at', { ascending: false });

    setMessagesLoading(false);

    if (error) {
      Alert.alert('Erreur', error.message);
      return;
    }

    const unique = new Map();

    (data || []).forEach(item => {
      const key = `${item.sender_id}_${item.product_id || ''}`;

      if (!unique.has(key)) {
        const product = products.find(
          p => String(p.id) === String(item.product_id)
        );

        unique.set(key, {
          otherUserId: item.sender_id,
          productId: item.product_id,
          productName: product?.name || 'Article',
          lastMessage: item.content,
          createdAt: item.created_at,
        });
      }
    });

    setInbox(Array.from(unique.values()));
  }

  // OUVRIR UNE CONVERSATION DEPUIS LA BOÎTE VENDEUR
  async function openInboxChat(chat) {
    if (!user) return;

    setActiveChat(chat);
    setMessages([]);
    setMessage('');

    await loadConversation(chat.otherUserId, chat.productId);
  }

  // ENVOYER UN MESSAGE
  async function sendMessage() {
    if (!user || !activeChat || !message.trim()) return;

    const content = message.trim();

    setMessage('');

    const { error } = await supabase
      .from('messages')
      .insert({
        sender_id: user.id,
        receiver_id: activeChat.otherUserId,
        product_id: activeChat.productId
          ? String(activeChat.productId)
          : null,
        content,
      });

    if (error) {
      setMessage(content);
      Alert.alert('Erreur d’envoi', error.message);
      return;
    }

    await loadConversation(
      activeChat.otherUserId,
      activeChat.productId
    );

    if (userRole === 'seller') {
      await loadInbox();
    }
  }

  // RAFRAÎCHISSEMENT AUTOMATIQUE DES MESSAGES
  useEffect(() => {
    if (!user || !activeChat) return;

    const channel = supabase
      .channel(`conversation-${user.id}-${activeChat.otherUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        payload => {
          const row = payload.new || payload.old;

          if (
            row &&
            (
              (row.sender_id === user.id &&
                row.receiver_id === activeChat.otherUserId) ||
              (row.sender_id === activeChat.otherUserId &&
                row.receiver_id === user.id)
            ) &&
            String(row.product_id || '') ===
              String(activeChat.productId || '')
          ) {
            loadConversation(
              activeChat.otherUserId,
              activeChat.productId
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    user?.id,
    activeChat?.otherUserId,
    activeChat?.productId,
  ]);

  // ==================================
  // AJOUT D'UN PRODUIT VENDEUR
  // ==================================

  async function addProduct() {
    if (!user) {
      setProductStatus('Connecte-toi pour ajouter un article.');
      setPage('Compte');
      return;
    }

    if (userRole !== 'seller') {
      setProductStatus('Ton compte doit être activé comme vendeur.');
      return;
    }

    if (!productName.trim()) {
      setProductStatus('Entre le nom de ton article.');
      return;
    }

    const price = Number(productPrice);

    if (!productPrice || !Number.isFinite(price) || price <= 0) {
      setProductStatus('Entre un prix valide en FCFA.');
      return;
    }

    setUploading(true);
    setProductStatus('Enregistrement en cours...');

    try {
      let imageUrl = null;

      if (productImage) {
        setProductStatus('Envoi de la photo...');
        imageUrl = await uploadProductImage();
      }

      const { error } = await supabase
        .from('products')
        .insert({
          seller_id: user.id,
          name: productName.trim(),
          price,
          category: productCategory,
          description: '',
          image_url: imageUrl,
        });

      if (error) throw error;

      setProductName('');
      setProductPrice('');
      setProductImage(null);

      await loadProducts();

      setProductStatus('Article ajouté avec succès !');
    } catch (error) {
      setProductStatus('Erreur : ' + error.message);
    } finally {
      setUploading(false);
    }
  }

  // ==================================
  // COMPOSANTS
  // ==================================

  function Header() {
    return (
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>RAS MARKET</Text>
          <Text style={styles.tagline}>La boutique en ligne</Text>
        </View>
      </View>
    );
  }

  function ProductCard({ item }) {
    return (
      <View style={styles.productCard}>
        <View style={styles.productImage}>
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.productPhoto}
              resizeMode="cover"
            />
          ) : (
            <Text style={{ fontSize: 48 }}>{item.emoji}</Text>
          )}
        </View>

        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productPrice}>{money(item.price)}</Text>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => openSellerChat(item)}
        >
          <Text style={styles.addButtonText}>
            Contacter le vendeur 💬
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ACCUEIL
  function Home() {
    return (
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.banner}>
          <Text style={styles.bannerSmall}>BIENVENUE CHEZ</Text>
          <Text style={styles.bannerTitle}>RAS MARKET</Text>

          <Text style={styles.bannerDescription}>
            Découvrez vos vêtements et accessoires préférés.
          </Text>

          <TouchableOpacity
            style={styles.bannerButton}
            onPress={() => setPage('Boutique')}
          >
            <Text style={styles.bannerButtonText}>
              Découvrir la boutique
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Nos catégories</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categories.map(c => (
            <TouchableOpacity
              key={c}
              style={[
                styles.category,
                category === c && styles.categoryActive
              ]}
              onPress={() => {
                setCategory(c);
                setPage('Boutique');
              }}
            >
              <Text style={[
                styles.categoryText,
                category === c && { color: COLORS.white }
              ]}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.sectionTitle}>Articles populaires</Text>

        <View style={styles.productGrid}>
          {products.slice(0, 4).map(item => (
            <ProductCard key={item.id} item={item} />
          ))}
        </View>
      </ScrollView>
    );
  }

  // BOUTIQUE
  function Shop() {
    return (
      <ScrollView>
        <Text style={styles.pageTitle}>Notre boutique</Text>

        <TextInput
          style={styles.search}
          placeholder="Rechercher un article..."
          placeholderTextColor={COLORS.muted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categories.map(c => (
            <TouchableOpacity
              key={c}
              style={[
                styles.category,
                category === c && styles.categoryActive
              ]}
              onPress={() => setCategory(c)}
            >
              <Text style={[
                styles.categoryText,
                category === c && { color: COLORS.white }
              ]}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.productGrid}>
          {filtered.map(item => (
            <ProductCard key={item.id} item={item} />
          ))}
        </View>

        {filtered.length === 0 && (
          <Text style={styles.empty}>Aucun article trouvé.</Text>
        )}
      </ScrollView>
    );
  }

  // MESSAGERIE
  function Messages() {
    if (!user) {
      return (
        <View>
          <Text style={styles.pageTitle}>Messagerie</Text>
          <Text style={styles.empty}>
            Connecte-toi pour accéder à tes conversations.
          </Text>
          <TouchableOpacity
            style={styles.mainButton}
            onPress={() => setPage('Compte')}
          >
            <Text style={styles.mainButtonText}>Se connecter</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // BOÎTE DE RÉCEPTION DU VENDEUR
    if (!activeChat && userRole === 'seller') {
      return (
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Messages reçus</Text>

          <TouchableOpacity
            style={styles.outlineButton}
            onPress={loadInbox}
          >
            <Text style={styles.outlineButtonText}>
              Actualiser les conversations
            </Text>
          </TouchableOpacity>

          {messagesLoading && (
            <ActivityIndicator color={COLORS.brown} />
          )}

          <ScrollView>
            {inbox.map((chat, index) => (
              <TouchableOpacity
                key={`${chat.otherUserId}-${chat.productId}-${index}`}
                style={styles.inboxItem}
                onPress={() => openInboxChat(chat)}
              >
                <Text style={styles.productName}>
                  Conversation client
                </Text>

                <Text style={styles.mutedText}>
                  Article : {chat.productName}
                </Text>

                <Text style={styles.inboxMessage}>
                  {chat.lastMessage}
                </Text>
              </TouchableOpacity>
            ))}

            {inbox.length === 0 && !messagesLoading && (
              <Text style={styles.empty}>
                Aucun message reçu pour le moment.
              </Text>
            )}
          </ScrollView>
        </View>
      );
    }

    // CLIENT SANS CONVERSATION
    if (!activeChat) {
      return (
        <View>
          <Text style={styles.pageTitle}>Messagerie</Text>
          <Text style={styles.empty}>
            Pour contacter un vendeur, ouvre un article et appuie sur
            « Contacter le vendeur ».
          </Text>
        </View>
      );
    }

    // CONVERSATION OUVERTE
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.chatHeader}>
          <TouchableOpacity
            onPress={() => {
              setActiveChat(null);
              setMessages([]);
              setMessage('');

              if (userRole === 'seller') {
                loadInbox();
              }
            }}
          >
            <Text style={styles.backText}>← Retour</Text>
          </TouchableOpacity>

          <Text style={styles.chatTitle}>
            {activeChat.productName || 'Conversation'}
          </Text>

          <Text style={styles.mutedText}>
            Discussion privée
          </Text>
        </View>

        <ScrollView
          style={styles.messageArea}
          contentContainerStyle={{ paddingBottom: 15 }}
        >
          {messagesLoading && (
            <ActivityIndicator color={COLORS.brown} />
          )}

          {messages.map(m => {
            const mine = m.sender_id === user.id;

            return (
              <View
                key={m.id}
                style={[
                  styles.messageBubble,
                  mine && styles.myMessage
                ]}
              >
                <Text style={styles.messageSender}>
                  {mine ? 'Vous' : 'Votre interlocuteur'}
                </Text>

                <Text style={styles.messageContent}>
                  {m.content}
                </Text>

                <Text style={styles.messageDate}>
                  {new Date(m.created_at).toLocaleString('fr-FR')}
                </Text>
              </View>
            );
          })}

          {messages.length === 0 && !messagesLoading && (
            <Text style={styles.empty}>
              Commence la conversation avec un message.
            </Text>
          )}
        </ScrollView>

        <View style={styles.messageInputRow}>
          <TextInput
            style={styles.messageInput}
            placeholder="Écrire un message..."
            value={message}
            onChangeText={setMessage}
            multiline
          />

          <TouchableOpacity
            style={styles.sendButton}
            onPress={sendMessage}
          >
            <Text style={styles.sendText}>Envoyer</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // COMPTE
  function Account() {
    if (user) {
      return (
        <ScrollView>
          <Text style={styles.pageTitle}>Mon compte</Text>

          <View style={styles.accountCard}>
            <Text style={{ fontSize: 42 }}>👤</Text>

            <Text style={styles.productName}>
              {user.user_metadata?.full_name || 'Bienvenue'}
            </Text>

            <Text style={styles.mutedText}>{user.email}</Text>

            <Text style={styles.mutedText}>
              Téléphone : {user.user_metadata?.phone || 'Non renseigné'}
            </Text>

            <Text style={styles.mutedText}>
              Type de compte : {userRole === 'seller' ? 'Vendeur' : 'Client'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.mainButton}
            onPress={signOut}
          >
            <Text style={styles.mainButtonText}>Se déconnecter</Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }

    return (
      <ScrollView>
        <Text style={styles.pageTitle}>Mon compte</Text>

        <View style={styles.accountCard}>
          <Text style={{ fontSize: 42 }}>👤</Text>
          <Text style={styles.productName}>Bienvenue sur RAS MARKET</Text>
          <Text style={styles.mutedText}>
            Crée ton compte ou connecte-toi.
          </Text>
        </View>

        {isSignup && (
          <>
            <TextInput
              style={styles.field}
              placeholder="Ton nom complet"
              value={fullName}
              onChangeText={setFullName}
            />

            <TextInput
              style={styles.field}
              placeholder="Ton numéro de téléphone"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            <Text style={styles.mutedText}>Type de compte</Text>

            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[
                  styles.roleButton,
                  accountRole === 'client' && styles.roleActive
                ]}
                onPress={() => setAccountRole('client')}
              >
                <Text style={styles.roleText}>Client</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.roleButton,
                  accountRole === 'seller' && styles.roleActive
                ]}
                onPress={() => setAccountRole('seller')}
              >
                <Text style={styles.roleText}>Vendeur</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        <TextInput
          style={styles.field}
          placeholder="Adresse e-mail"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.field}
          placeholder="Mot de passe (6 caractères minimum)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          style={styles.mainButton}
          onPress={isSignup ? signUp : signIn}
          disabled={loading}
        >
          <Text style={styles.mainButtonText}>
            {isSignup ? 'Créer mon compte' : 'Se connecter'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.outlineButton}
          onPress={() => setIsSignup(!isSignup)}
        >
          <Text style={styles.outlineButtonText}>
            {isSignup
              ? 'J’ai déjà un compte : me connecter'
              : 'Créer un nouveau compte'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ESPACE VENDEUR
  function Seller() {
    if (!user) {
      return (
        <View>
          <Text style={styles.pageTitle}>Espace vendeur</Text>

          <Text style={styles.empty}>
            Connecte-toi à un compte vendeur pour continuer.
          </Text>

          <TouchableOpacity
            style={styles.mainButton}
            onPress={() => {
              setIsSignup(true);
              setAccountRole('seller');
              setPage('Compte');
            }}
          >
            <Text style={styles.mainButtonText}>
              Créer un compte vendeur
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (userRole !== 'seller') {
      return (
        <View>
          <Text style={styles.pageTitle}>Espace vendeur</Text>

          <Text style={styles.empty}>
            Ton compte n'est pas encore reconnu comme vendeur.
          </Text>

          <TouchableOpacity
            style={styles.mainButton}
            onPress={repairSellerAccount}
          >
            <Text style={styles.mainButtonText}>
              Activer mon compte vendeur
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <ScrollView>
        <Text style={styles.pageTitle}>Espace vendeur</Text>

        <View style={styles.accountCard}>
          <Text style={{ fontSize: 40 }}>🏪</Text>
          <Text style={styles.productName}>Vends sur RAS MARKET</Text>
          <Text style={styles.mutedText}>
            Ajoute tes vêtements et accessoires.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.mainButton}
          onPress={() => {
            setActiveChat(null);
            loadInbox();
            setPage('Messages');
          }}
        >
          <Text style={styles.mainButtonText}>
            💬 Voir les messages des clients
          </Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Ajouter un article</Text>

        <TextInput
          style={styles.field}
          placeholder="Nom de l'article"
          value={productName}
          onChangeText={setProductName}
        />

        <TextInput
          style={styles.field}
          placeholder="Prix en FCFA"
          keyboardType="numeric"
          value={productPrice}
          onChangeText={setProductPrice}
        />

        <Text style={styles.mutedText}>Catégorie</Text>

        <View style={styles.roleRow}>
          {['Vêtements', 'Accessoires'].map(c => (
            <TouchableOpacity
              key={c}
              style={[
                styles.roleButton,
                productCategory === c && styles.roleActive
              ]}
              onPress={() => setProductCategory(c)}
            >
              <Text style={styles.roleText}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Photo de l'article</Text>

        {productImage && (
          <Image
            source={{ uri: productImage.uri }}
            style={styles.selectedPhoto}
            resizeMode="cover"
          />
        )}

        <TouchableOpacity
          style={styles.outlineButton}
          onPress={chooseProductImage}
        >
          <Text style={styles.outlineButtonText}>
            {productImage ? 'Changer la photo' : '📷 Choisir une photo'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.mainButton}
          onPress={addProduct}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.mainButtonText}>Ajouter l'article</Text>
          )}
        </TouchableOpacity>

        {productStatus !== '' && (
          <Text style={styles.statusText}>{productStatus}</Text>
        )}

        <Text style={styles.mutedText}>
          Commission RAS MARKET : 10 % par vente.
        </Text>
      </ScrollView>
    );
  }

  // NAVIGATION
  const pages = {
    Accueil: <Home />,
    Boutique: <Shop />,
    Messages: <Messages />,
    Compte: <Account />,
    Vendeur: <Seller />,
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator size="large" color={COLORS.brown} />
        <Text style={styles.mutedText}>
          Chargement de RAS MARKET...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Header />

      <View style={styles.content}>
        {pages[page] || <Home />}
      </View>

      <View style={styles.navigation}>
        {[
          ['Accueil', '🏠'],
          ['Boutique', '🛍️'],
          ['Messages', '💬'],
          ['Compte', '👤'],
          ['Vendeur', '🏪'],
        ].map(([name, emoji]) => (
          <TouchableOpacity
            key={name}
            style={styles.navItem}
            onPress={() => {
              if (name === 'Messages') {
                setActiveChat(null);
                setMessages([]);

                if (userRole === 'seller') {
                  loadInbox();
                }
              }

              setPage(name);
            }}
          >
            <Text style={{ fontSize: 19 }}>{emoji}</Text>

            <Text style={[
              styles.navText,
              page === name && styles.navActive
            ]}>
              {name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

// ==================================
// STYLES RAS MARKET
// ==================================

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.beige,
    paddingTop: 25,
  },

  header: {
    backgroundColor: COLORS.brown,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  logo: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 1,
  },

  tagline: {
    color: COLORS.light,
    fontSize: 11,
  },

  content: {
    flex: 1,
    padding: 14,
  },

  banner: {
    backgroundColor: COLORS.brown,
    padding: 25,
    borderRadius: 20,
    marginBottom: 20,
  },

  bannerSmall: {
    color: COLORS.light,
    fontSize: 12,
    letterSpacing: 2,
  },

  bannerTitle: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: '900',
    marginVertical: 8,
  },

  bannerDescription: {
    color: COLORS.white,
    fontSize: 14,
    marginBottom: 18,
  },

  bannerButton: {
    backgroundColor: COLORS.beige,
    padding: 12,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },

  bannerButtonText: {
    color: COLORS.brown,
    fontWeight: 'bold',
  },

  sectionTitle: {
    color: COLORS.dark,
    fontSize: 19,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 12,
  },

  pageTitle: {
    color: COLORS.dark,
    fontSize: 25,
    fontWeight: '900',
    marginBottom: 15,
  },

  category: {
    backgroundColor: COLORS.light,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 12,
  },

  categoryActive: {
    backgroundColor: COLORS.brown,
  },

  categoryText: {
    color: COLORS.dark,
    fontWeight: '600',
  },

  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  productCard: {
    width: '48%',
    backgroundColor: COLORS.white,
    padding: 10,
    borderRadius: 15,
    marginBottom: 12,
  },

  productImage: {
    backgroundColor: COLORS.beige,
    height: 105,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  productPhoto: {
    width: '100%',
    height: '100%',
  },

  selectedPhoto: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: COLORS.light,
  },

  productName: {
    color: COLORS.dark,
    fontWeight: 'bold',
    marginTop: 8,
  },

  productPrice: {
    color: COLORS.brown,
    fontWeight: 'bold',
    marginTop: 5,
  },

  addButton: {
    backgroundColor: COLORS.brown,
    padding: 9,
    borderRadius: 9,
    marginTop: 10,
    alignItems: 'center',
  },

  addButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  search: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },

  empty: {
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: 30,
    marginBottom: 20,
    fontSize: 16,
  },

  mutedText: {
    color: COLORS.muted,
    marginVertical: 8,
  },

  statusText: {
    color: COLORS.brown,
    fontWeight: 'bold',
    marginVertical: 12,
    lineHeight: 21,
  },

  messageArea: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 12,
  },

  messageBubble: {
    backgroundColor: COLORS.light,
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    alignSelf: 'flex-start',
    maxWidth: '85%',
  },

  myMessage: {
    backgroundColor: '#E6CBAE',
    alignSelf: 'flex-end',
  },

  messageSender: {
    fontWeight: 'bold',
    color: COLORS.brown,
    marginBottom: 4,
    fontSize: 11,
  },

  messageContent: {
    color: COLORS.dark,
    fontSize: 14,
  },

  messageDate: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 6,
  },

  messageInputRow: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
    alignItems: 'flex-end',
  },

  messageInput: {
    flex: 1,
    backgroundColor: COLORS.white,
    padding: 12,
    borderRadius: 12,
    maxHeight: 100,
  },

  sendButton: {
    backgroundColor: COLORS.brown,
    padding: 12,
    borderRadius: 12,
    justifyContent: 'center',
  },

  sendText: {
    color: COLORS.white,
    fontWeight: 'bold',
  },

  chatHeader: {
    backgroundColor: COLORS.white,
    padding: 13,
    borderRadius: 12,
    marginBottom: 10,
  },

  backText: {
    color: COLORS.brown,
    fontWeight: 'bold',
    marginBottom: 8,
  },

  chatTitle: {
    color: COLORS.dark,
    fontSize: 18,
    fontWeight: 'bold',
  },

  inboxItem: {
    backgroundColor: COLORS.white,
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
  },

  inboxMessage: {
    color: COLORS.brown,
    marginTop: 5,
  },

  accountCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    marginBottom: 15,
  },

  field: {
    backgroundColor: COLORS.white,
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },

  mainButton: {
    backgroundColor: COLORS.brown,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },

  mainButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
  },

  outlineButton: {
    borderColor: COLORS.brown,
    borderWidth: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
  },

  outlineButtonText: {
    color: COLORS.brown,
    fontWeight: 'bold',
  },

  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },

  roleButton: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.light,
    alignItems: 'center',
  },

  roleActive: {
    backgroundColor: '#C6A17E',
    borderWidth: 1,
    borderColor: COLORS.brown,
  },

  roleText: {
    color: COLORS.dark,
    fontWeight: 'bold',
  },

  navigation: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    justifyContent: 'space-around',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderColor: COLORS.light,
  },

  navItem: {
    alignItems: 'center',
    flex: 1,
  },

  navText: {
    fontSize: 9,
    color: COLORS.muted,
    marginTop: 3,
  },

  navActive: {
    color: COLORS.brown,
    fontWeight: '900',
  },
});
